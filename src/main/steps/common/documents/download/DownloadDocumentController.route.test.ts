import { AxiosHeaders } from 'axios';
import express from 'express';
import request from 'supertest';

import { mockRequest } from '../../../../../test/unit/utils/mockRequest';
import { CosApiClient } from '../../../../app/case/CosApiClient';
import { CaseType, PartyType, YesOrNo } from '../../../../app/case/definition';
import { AppRequest } from '../../../../app/controller/AppRequest';
import { DOWNLOAD_DOCUMENT, DOWNLOAD_DOCUMENT_BY_TYPE } from '../../../../steps/urls';
import { CitizenOrders } from '../definitions';
import { getOrderDocuments } from '../view/utils';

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

  describe.each([PartyType.APPLICANT, PartyType.RESPONDENT])('%s', partyType => {
    const userId = partyType === PartyType.RESPONDENT ? 'respondent-id' : 'applicant-id';
    const otherParty = partyType === PartyType.RESPONDENT ? PartyType.APPLICANT : PartyType.RESPONDENT;
    const createApp = (fileName: string, overrides = {}) => {
      const app = express();
      const sessionRequest = mockRequest({
        session: { user: { id: userId, accessToken: 'token' } },
        userCase: {
          caseTypeOfApplication: CaseType.FL401,
          caseInvites: [{ value: { isApplicant: YesOrNo.NO, invitedUserId: 'respondent-id', partyId: 'party' } }],
          respondentsFL401: { user: { idamId: 'respondent-id' } },
          respondents: [{ id: 'party', value: { user: { idamId: 'respondent-id' } } }],
          finalDocument: { document_url: `documents/${documentId}`, document_filename: fileName },
          ...overrides,
        },
      });
      sessionRequest.locals.logger.warn = jest.fn();
      app.use((req, _res, next) => {
        const appRequest = req as AppRequest;
        appRequest.session = sessionRequest.session;
        appRequest.locals = sessionRequest.locals;
        next();
      });
      const controller = new DownloadDocumentController();
      app.get([DOWNLOAD_DOCUMENT_BY_TYPE, DOWNLOAD_DOCUMENT], (req, res) =>
        controller.download(req as AppRequest, res)
      );
      return app;
    };

    test.each([CaseType.C100, CaseType.FL401])(
      '%s only allows downloads of confidential documents from the same party',
      async caseTypeOfApplication => {
        const fileName = 'Confidential_statement.pdf';
        const document = { document_url: `documents/${documentId}`, document_filename: fileName };
        for (const owner of [otherParty, partyType]) {
          const app = createApp(fileName, {
            caseTypeOfApplication,
            finalDocument: undefined,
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
      const response = await request(createApp('test.pdf')).get(path);
      expect(response.status).toBe(403);
      expect(downloadDocumentMock).not.toHaveBeenCalled();
    });

    test.each([null, ''])('uses the link filename when the case filename is %p', async filename => {
      const app = createApp('test.pdf', {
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

      const response = await request(createApp(fileName)).get(document.documentDownloadUrl);

      expect(response.status).toBe(200);
      expect(response.text).toBe('document contents');
      expect(response.headers['content-disposition']).toBe(`inline; filename=${fileName};`);
      expect(downloadDocumentMock).toHaveBeenCalledWith(documentId, userId);
    });

    test('existing unencoded download links still work', async () => {
      const response = await request(createApp('court order.pdf')).get(
        `/${partyType}/documents/download/${documentId}/court_--_order.pdf/forceDownload`
      );

      expect(response.status).toBe(200);
      expect(response.headers['content-disposition']).toBe('attachment; filename=court order.pdf;');
      expect(downloadDocumentMock).toHaveBeenCalledWith(documentId, userId);
    });

    test('downloads by document type keep the original filename', async () => {
      const fileName = '23/09/2026 - application.pdf';
      const response = await request(createApp(fileName)).get(
        `/${partyType}/documents/download/type/c100-application/en`
      );

      expect(response.status).toBe(200);
      expect(response.headers['content-disposition']).toBe(`inline; filename=${fileName};`);
      expect(downloadDocumentMock).toHaveBeenCalledWith(documentId, userId);
    });
  });
});
