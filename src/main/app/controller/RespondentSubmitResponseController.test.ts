import { AxiosResponse } from 'axios';

import { mockRequest } from '../../../test/unit/utils/mockRequest';
import { mockResponse } from '../../../test/unit/utils/mockResponse';
import { CosApiClient } from '../case/CosApiClient';
import { CaseType, Document } from '../case/definition';

import { RespondentSubmitResponseController } from './RespondentSubmitResponseController';

describe('RespondentSubmitResponseController', () => {
  const controller = new RespondentSubmitResponseController();
  const createRequest = (language = 'en') =>
    mockRequest({
      params: { language },
      session: { user: { id: 'user-id', accessToken: 'token' } },
      userCase: {
        id: 'case-id',
        caseTypeOfApplication: CaseType.C100,
        caseInvites: [{ value: { partyId: 'party-id', invitedUserId: 'user-id' } }],
        respondents: [{ id: 'party-id', value: { user: { idamId: 'user-id' } } }],
      },
    });
  const generateDraft = jest.spyOn(CosApiClient.prototype, 'generateC7DraftDocument');
  const downloadDocument = jest.spyOn(CosApiClient.prototype, 'downloadDocument');
  const draft = {
    document_filename: 'C7 draft.pdf',
    document_url: 'documents/draft-id',
    document_binary_url: 'documents/draft-id/binary',
  } as Document;

  beforeEach(() => {
    jest.clearAllMocks();
    generateDraft.mockResolvedValue(draft);
    downloadDocument.mockResolvedValue({
      headers: { 'content-type': 'application/pdf' },
      data: 'draft contents',
    } as AxiosResponse);
  });

  test.each(['en', 'cy'])('downloads the generated C7 draft in %s', async language => {
    const req = createRequest(language);
    const res = mockResponse();
    await controller.generateAndDownloadC7ResponseDraftDocument(req, res);

    expect(generateDraft).toHaveBeenCalledWith('case-id', 'party-id', language === 'cy');
    expect(downloadDocument).toHaveBeenCalledWith('draft-id', 'user-id');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', 'attachment; filename=C7 draft.pdf;');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
    expect(res.end).toHaveBeenCalledWith('draft contents');
    expect(req.params).toEqual({ language });
  });

  test('does not download a draft if generation fails', async () => {
    generateDraft.mockRejectedValueOnce(new Error('Generation failed'));
    await expect(
      controller.generateAndDownloadC7ResponseDraftDocument(createRequest(), mockResponse())
    ).rejects.toThrow('Generation failed');
    expect(downloadDocument).not.toHaveBeenCalled();
  });

  test('does not download an incomplete draft', async () => {
    generateDraft.mockResolvedValueOnce({ ...draft, document_url: '' });
    await expect(
      controller.generateAndDownloadC7ResponseDraftDocument(createRequest(), mockResponse())
    ).rejects.toThrow('Incomplete C7 draft document');
    expect(downloadDocument).not.toHaveBeenCalled();
  });

  test('rejects a request without a case party', async () => {
    const response = mockResponse();
    await controller.generateAndDownloadC7ResponseDraftDocument(mockRequest(), response);
    expect(response.status).toHaveBeenCalledWith(403);
    expect(generateDraft).not.toHaveBeenCalled();
    expect(downloadDocument).not.toHaveBeenCalled();
  });
});
