import { AxiosHeaders } from 'axios';
import express from 'express';
import request from 'supertest';

import { mockRequest } from '../../../../../test/unit/utils/mockRequest';
import { mockResponse } from '../../../../../test/unit/utils/mockResponse';
import { CosApiClient } from '../../../../app/case/CosApiClient';
import { CaseType, PartyType, State, YesOrNo } from '../../../../app/case/definition';
import { AppRequest } from '../../../../app/controller/AppRequest';
import { DOWNLOAD_DOCUMENT, DOWNLOAD_DOCUMENT_BY_TYPE } from '../../../../steps/urls';
import { generateContent as applicantHearings } from '../../../applicant/yourhearings/hearings/content';
import { generateContent as confirmation } from '../../../c100-rebuild/confirmation-page/content';
import { generateContent as respondentHearings } from '../../../respondent/yourhearings/hearings/content';
import SubmitResponse from '../../../tasklistresponse/summary/postController';
import { generateContent as summary } from '../../../tasklistresponse/summary-confirmation/content';
import CaseDataController from '../../CaseDataController';
import { CommonContent } from '../../common.content';
import { generateContent as refuge } from '../../refuge/refuge-document-already-uploaded/content';
import { CitizenApplicationPacks, CitizenOrders, DocumentCategory } from '../definitions';
import { getApplicationPackDocuments, getOrderDocuments } from '../view/utils';

import DownloadDocumentController from './DownloadDocumentController';

jest.mock('../../../../app/case/CosApiClient');

describe('citizen document download links', () => {
  const documentId = 'document-id';

  const downloadDocumentMock = jest.spyOn(CosApiClient.prototype, 'downloadDocument');

  beforeEach(() => {
    jest.clearAllMocks();
    downloadDocumentMock.mockResolvedValue({
      data: 'document contents',
      headers: { 'content-type': 'text/plain' },
      status: 200,
      statusText: 'OK',
      config: { headers: new AxiosHeaders() },
    });
  });

  const file = (id: string, name = `${id}.pdf`) => ({ document_url: `documents/${id}`, document_filename: name });
  const sessionFor = (party: PartyType, data = {}) => {
    const req = mockRequest({
      session: { user: { id: `${party}-id`, accessToken: 'token' } },
      userCase: {
        caseTypeOfApplication: CaseType.C100,
        caseInvites: [{ value: { isApplicant: YesOrNo.NO, invitedUserId: 'respondent-id', partyId: 'party' } }],
        respondentsFL401: { user: { idamId: 'respondent-id' } },
        respondents: [
          { id: 'party', value: { dateOfBirth: '1990-01-01', address: {}, user: { idamId: 'respondent-id' } } },
        ],
        ...data,
      },
    });
    req.locals.logger.warn = jest.fn();
    return req;
  };

  const content = (req: AppRequest) =>
    ({ language: 'en', userCase: req.session.userCase, additionalData: { req } }) as unknown as CommonContent;

  const createApp = (sessionRequest: AppRequest) => {
    const app = express();
    app.use((req, _res, next) => {
      const appRequest = req as AppRequest;
      appRequest.session = sessionRequest.session;
      appRequest.locals = sessionRequest.locals;
      next();
    });
    const controller = new DownloadDocumentController();
    app.get([DOWNLOAD_DOCUMENT_BY_TYPE, DOWNLOAD_DOCUMENT], (req, res) => controller.download(req as AppRequest, res));
    return app;
  };

  test.each(['c100DraftDoc', 'finalDocument'])('downloads %s from the C100 confirmation page', async field => {
    const req = sessionFor(PartyType.APPLICANT, { [field]: file(field) });
    const link = confirmation(content(req)).draftApplicationDownloadUrl as string;
    const response = await request(createApp(req)).get(link);
    expect(response.status).toBe(200);
    expect(downloadDocumentMock).toHaveBeenCalledWith(field, 'applicant-id');
  });

  test('downloads the C7 and both C1A documents after submission', async () => {
    const req = sessionFor(PartyType.RESPONDENT);
    const respondentDocuments = [
      DocumentCategory.RESPONDENT_C7_RESPONSE_TO_APPLICATION,
      DocumentCategory.RESPONDENT_C1A_RESPONSE_TO_APPLICATION,
      DocumentCategory.RESPONDENT_RESPOND_TO_C1A,
    ].map(categoryId => ({
      categoryId,
      partyId: req.session.user.id,
      partyType: PartyType.RESPONDENT,
      documentLanguage: 'en',
      document: file(categoryId),
    }));
    jest
      .spyOn(CosApiClient.prototype, 'submitC7Response')
      .mockResolvedValueOnce({ ...req.session.userCase, respondentDocuments });
    await new SubmitResponse({}).submitC7Response(req, mockResponse());
    const links = summary(content(req)).DownloadLinks as { isVisible: boolean; href: string; id: string }[];
    const visible = links.filter(link => link.isVisible);
    expect(visible).toHaveLength(3);
    const app = createApp(req);
    for (const link of visible) {
      await request(app).get(link.href).expect(200);
      expect(downloadDocumentMock).toHaveBeenLastCalledWith(link.id, 'respondent-id');
    }
  });

  const c8 = file('c8');
  const c8Link = (req: AppRequest) => (refuge(content(req)).c8Document as { href: string }).href;
  const draftC8Link = (req: AppRequest) => {
    req.originalUrl = '/c100-rebuild/';
    req.params.id = 'person';
    return c8Link(req);
  };
  const draft = {
    caseId: 'draft',
    caseTypeOfApplication: CaseType.C100,
    state: State.CASE_DRAFT,
    appl_allApplicants: [
      { id: 'person', applicantFirstName: 'Sam', applicantLastName: 'Jones', refugeConfidentialityC8Form: c8 },
    ],
  };

  test.each([
    [CaseType.C100, PartyType.APPLICANT],
    [CaseType.C100, PartyType.RESPONDENT],
    [CaseType.FL401, PartyType.APPLICANT],
    [CaseType.FL401, PartyType.RESPONDENT],
  ] as const)('%s %s can open their saved C8 form', async (caseType, party) => {
    const user = { idamId: `${party}-id` };
    const value = { user, refugeConfidentialityC8Form: c8 };
    const req = sessionFor(party, {
      caseTypeOfApplication: caseType,
      refugeDocument: c8,
      ...(caseType === CaseType.C100 ? { [`${party}s`]: [{ id: 'party', value }] } : { [`${party}sFL401`]: value }),
    });
    await request(createApp(req)).get(c8Link(req)).expect(200);
    expect(downloadDocumentMock).toHaveBeenCalledWith('c8', user.idamId);
  });

  test('opens a C8 while completing a new C100 application', async () => {
    const req = sessionFor(PartyType.APPLICANT, { ...draft, state: State.AWAITING_SUBMISSION_TO_HMCTS });
    req.session.c100DraftEditor = { caseId: draft.caseId, userId: req.session.user.id };
    await request(createApp(req)).get(draftC8Link(req)).expect(200);
    expect(downloadDocumentMock).toHaveBeenCalledWith('c8', 'applicant-id');
  });

  test('opens the C8 form after resuming a C100 draft', async () => {
    const req = sessionFor(PartyType.APPLICANT);
    req.params.caseId = draft.caseId;
    req.locals.C100Api.retrieveCaseById = jest.fn().mockResolvedValueOnce(draft);
    await new CaseDataController().getC100ApplicantCase(req, mockResponse());
    await request(createApp(req)).get(draftC8Link(req)).expect(200);
    expect(downloadDocumentMock).toHaveBeenCalledWith('c8', 'applicant-id');
  });

  test('only the uploader can reopen a new C8 on the same case', async () => {
    const req = sessionFor(PartyType.APPLICANT, { refugeDocument: c8 });
    req.session.c8Upload = {
      caseId: req.session.userCase.id,
      userId: req.session.user.id,
      documentUrl: c8.document_url,
    };
    const app = createApp(req);
    const link = c8Link(req);
    await request(app).get(link).expect(200);
    req.session.user.id = 'other-user';
    await request(app).get(link).expect(403);
    req.session.user.id = 'applicant-id';
    req.session.userCase.id = 'other-case';
    await request(app).get(link).expect(403);
    expect(downloadDocumentMock).toHaveBeenCalledTimes(1);
  });

  test("rejects another applicant's C8 in the case list", async () => {
    const req = sessionFor(PartyType.APPLICANT, {
      applicants: [{ value: { user: { idamId: 'other' }, refugeConfidentialityC8Form: c8 } }],
      refugeDocument: c8,
      applicantDocuments: [{ document: c8 }],
    });
    await request(createApp(req)).get(c8Link(req)).expect(403);
    expect(downloadDocumentMock).not.toHaveBeenCalled();
  });

  test.each([
    [PartyType.RESPONDENT, 'respondent-id', State.CASE_DRAFT],
    [PartyType.APPLICANT, 'other-user', State.CASE_DRAFT],
    [PartyType.APPLICANT, 'applicant-id', State.CASE_SUBMITTED_PAID],
  ] as const)('rejects a C8 download for %s with editor %s in %s', async (party, userId, state) => {
    const req = sessionFor(party, { ...draft, state });
    req.session.c100DraftEditor = { caseId: draft.caseId, userId };
    await request(createApp(req)).get(`/${party}/documents/download/c8/c8.pdf`).expect(403);
    expect(downloadDocumentMock).not.toHaveBeenCalled();
  });

  test.each([
    [PartyType.APPLICANT, '', 'applicant-pack'],
    [PartyType.RESPONDENT, '', 'respondent-pack'],
    [PartyType.APPLICANT, 'to-be-served', 'respondent-pack'],
  ] as const)(
    '%s downloads the correct application pack (context=%p, document=%s)',
    async (party, context, expected) => {
      const citizenApplicationPacks = [
        {
          applicantSoaPack: [file('applicant-pack')],
          respondentSoaPack: [file('respondent-pack')],
        },
      ] as CitizenApplicationPacks[];
      const [pack] = getApplicationPackDocuments(citizenApplicationPacks, party, context, 'en');
      await request(createApp(sessionFor(party, { citizenApplicationPacks })))
        .get(pack.documentDownloadUrl)
        .expect(200);
      expect(downloadDocumentMock).toHaveBeenCalledWith(expected, `${party}-id`);
    }
  );

  describe.each([PartyType.APPLICANT, PartyType.RESPONDENT])('%s', partyType => {
    const userId = `${partyType}-id`;
    const otherParty = partyType === PartyType.RESPONDENT ? PartyType.APPLICANT : PartyType.RESPONDENT;
    const appFor = (data: object) => createApp(sessionFor(partyType, data));

    test('downloads an order from the hearings page', async () => {
      const req = sessionFor(partyType, {
        orderCollection: [
          {
            value: {
              selectedHearingType: '1 Hearing',
              otherDetails: { orderCreatedDate: '2026-09-23' },
              orderDocument: file('hearing'),
            },
          },
        ],
      });
      const hearings = partyType === PartyType.APPLICANT ? applicantHearings : respondentHearings;
      const [order] = hearings(content(req)).hearingOrders as { href: string }[];
      await request(createApp(req)).get(order.href).expect(200);
      expect(downloadDocumentMock).toHaveBeenCalledWith('hearing', userId);
    });

    test('downloads the Welsh version of a bilingual order', async () => {
      const citizenOrders = [{ document: file('english'), documentWelsh: file('welsh') }] as CitizenOrders[];
      const [, welsh] = getOrderDocuments(citizenOrders, partyType, 'cy');
      await request(appFor({ citizenOrders })).get(welsh.documentDownloadUrl).expect(200);
      expect(downloadDocumentMock).toHaveBeenCalledWith('welsh', userId);
    });

    test.each([CaseType.C100, CaseType.FL401])(
      '%s only allows downloads of confidential documents from the same party',
      async caseTypeOfApplication => {
        const fileName = 'Confidential_statement.pdf';
        const document = { document_url: `documents/${documentId}`, document_filename: fileName };
        for (const owner of [otherParty, partyType]) {
          const app = appFor({
            caseTypeOfApplication,
            [`${owner}Documents`]: [{ partyType: owner, document }],
          });
          const response = await request(app).get(`/${partyType}/documents/download/${documentId}/statement.pdf`);
          expect(response.status).toBe(owner === partyType ? 200 : 403);
          expect(downloadDocumentMock).toHaveBeenCalledTimes(owner === partyType ? 1 : 0);
        }
      }
    );

    test.each([
      `/${partyType}/documents/download/unknown/test.pdf`,
      `/${otherParty}/documents/download/type/fl401-application/en`,
    ])('returns 403 for %s without calling COS', async path => {
      const response = await request(appFor({ finalDocument: file(documentId) })).get(path);
      expect(response.status).toBe(403);
      expect(downloadDocumentMock).not.toHaveBeenCalled();
    });

    test.each([null, ''])('uses the link filename when the case filename is %p', async filename => {
      const app = appFor({
        finalDocument: { document_url: `documents/${documentId}`, document_filename: filename },
      });
      const response = await request(app).get(`/${partyType}/documents/download/${documentId}/court_--_order.pdf`);

      expect(response.status).toBe(200);
      expect(response.headers['content-disposition']).toBe('inline; filename=court order.pdf;');
    });

    test.each([
      '23/09/2026 - C21 - Dec hrg order.pdf',
      'court order.pdf',
      'court_order.pdf',
      'order #1? 100%.pdf',
      'order %2F.pdf',
    ])('generated link reaches document retrieval for %s', async fileName => {
      const orders = [
        {
          madeDate: '2026-09-23',
          document: { document_url: `documents/${documentId}`, document_filename: fileName },
        },
      ] as CitizenOrders[];
      const [document] = getOrderDocuments(orders, partyType, 'en');

      const response = await request(appFor({ citizenOrders: orders })).get(document.documentDownloadUrl);

      expect(response.status).toBe(200);
      expect(response.text).toBe('document contents');
      expect(response.headers['content-disposition']).toBe(`inline; filename=${fileName};`);
      expect(downloadDocumentMock).toHaveBeenCalledWith(documentId, userId);
    });

    test('existing unencoded download links still work', async () => {
      const response = await request(appFor({ finalDocument: file(documentId, 'court order.pdf') })).get(
        `/${partyType}/documents/download/${documentId}/court_--_order.pdf/forceDownload`
      );

      expect(response.status).toBe(200);
      expect(response.headers['content-disposition']).toBe('attachment; filename=court order.pdf;');
      expect(downloadDocumentMock).toHaveBeenCalledWith(documentId, userId);
    });

    test('downloads by document type keep the original filename', async () => {
      const fileName = '23/09/2026 - application.pdf';
      const response = await request(appFor({ finalDocument: file(documentId, fileName) })).get(
        `/${partyType}/documents/download/type/c100-application/en`
      );

      expect(response.status).toBe(200);
      expect(response.headers['content-disposition']).toBe(`inline; filename=${fileName};`);
      expect(downloadDocumentMock).toHaveBeenCalledWith(documentId, userId);
    });
  });
});
