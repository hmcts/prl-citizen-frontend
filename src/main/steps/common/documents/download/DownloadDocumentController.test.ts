import { AxiosResponse } from 'axios';

import { mockRequest } from '../../../../../test/unit/utils/mockRequest';
import { mockResponse } from '../../../../../test/unit/utils/mockResponse';
import mockUserCase from '../../../../../test/unit/utils/mockUserCase';
import { CosApiClient } from '../../../../app/case/CosApiClient';
import { UserRole } from '../../../../app/case/definition';
import { DocumentCategory } from '../definitions';

import DownloadDocumentController from './DownloadDocumentController';
import { DOCUMENT_LANGUAGE } from './utils';

jest.mock('../../../../app/case/CosApiClient');
const req = mockRequest();
const res = mockResponse();

const controller = new DownloadDocumentController();
const downloadDocumentMock = jest.spyOn(CosApiClient.prototype, 'downloadDocument');

jest.mock('config');
jest.mock('axios');
jest.mock('../../../../app/auth/service/get-service-auth-token');

test('should throw an error if the download fails', async () => {
  req.params = { documentId: '123' };
  req.session.userCase.finalDocument = { document_url: 'documents/123', document_filename: 'test.pdf' };
  downloadDocumentMock.mockRejectedValueOnce({
    response: {
      status: 500,
    },
    config: {
      method: 'GET',
    },
  });
  await expect(controller.download(req, res)).rejects.toThrow('Error occured, cannot download the document.');
});
describe('DownloadDocumentController', () => {
  beforeEach(() => {
    downloadDocumentMock.mockResolvedValue({
      document_url: 'document_url/123',
      document_filename: 'c100_final_document',
      document_binary_url: 'document_url/123/binary',
      responseType: 'arraybuffer',
      headers: {
        'user-id': 'userId',
        'user-roles': UserRole.CITIZEN,
      },
    } as unknown as AxiosResponse);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });
  test('should download the final C100 application in English', async () => {
    req.session.userCase = {
      ...mockUserCase,
      finalDocument: {
        document_url: 'document_url/123',
        document_filename: 'c100_final_document',
        document_binary_url: 'document_url/123/binary',
      },
    };
    ((req.session.user = {
      idamId: '0c09b130-2eba-4ca8-a910-1f001bac01e6',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c100-application',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.ENGLISH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the draft C100 application in Welsh', async () => {
    req.session.userCase = {
      ...mockUserCase,
      c100DraftDocWelsh: {
        document_url: 'document_url/123',
        document_filename: 'c100_final_document',
        document_binary_url: 'document_url/123/binary',
      },
    };
    ((req.session.user = {
      idamId: '0c09b130-2eba-4ca8-a910-1f001bac01e6',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c100-application',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.WELSH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the FL401 application in Welsh', async () => {
    req.session.userCase = {
      ...mockUserCase,
      finalWelshDocument: {
        document_url: 'document_url/123',
        document_filename: 'c100_final_document',
        document_binary_url: 'document_url/123/binary',
      },
    };
    ((req.session.user = {
      idamId: '0c09b130-2eba-4ca8-a910-1f001bac01e6',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'fl401-application',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.WELSH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the CADA document in English', async () => {
    req.session.userCase = {
      ...mockUserCase,
      finalDocument: {
        document_url: 'document_url/123',
        document_filename: 'c100_final_document',
        document_binary_url: 'document_url/123/binary',
      },
    };
    ((req.session.user = {
      idamId: '0c09b130-2eba-4ca8-a910-1f001bac01e6',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'cada-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.ENGLISH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the AOH document in English', async () => {
    req.session.userCase = {
      ...mockUserCase,
      c1ADocument: {
        document_url: 'document_url/123',
        document_filename: 'c100_final_document',
        document_binary_url: 'document_url/123/binary',
      },
    };
    ((req.session.user = {
      idamId: '0c09b130-2eba-4ca8-a910-1f001bac01e6',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'aoh-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.ENGLISH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the AOH document in Welsh', async () => {
    req.session.userCase = {
      ...mockUserCase,
      c1AWelshDocument: {
        document_url: 'document_url/123',
        document_filename: 'c100_final_document',
        document_binary_url: 'document_url/123/binary',
      },
    };
    ((req.session.user = {
      idamId: '0c09b130-2eba-4ca8-a910-1f001bac01e6',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'aoh-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.WELSH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the C7 response document in English', async () => {
    req.session.userCase = {
      ...mockUserCase,
      respondentDocuments: [
        {
          partyId: '1234',
          partyType: 'respondent',
          categoryId: DocumentCategory.RESPONDENT_C7_RESPONSE_TO_APPLICATION,
          uploadedBy: 'test user',
          uploadedDate: '01/01/2024',
          reviewedDate: '01/01/2024',
          documentLanguage: DOCUMENT_LANGUAGE.ENGLISH,
          document: {
            document_url: 'MOCK_DOCUMENT_URL',
            document_binary_url: 'MOCK_DOCUMENT_BINARY_URL',
            document_filename: 'MOCK_FILENAME',
            document_hash: null,
            category_id: DocumentCategory.RESPONDENT_C7_RESPONSE_TO_APPLICATION,
            document_creation_date: '01/01/2024',
          },
          documentWelsh: null,
        },
      ],
    };
    ((req.session.user = {
      id: '1234',
      idamId: '1234',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c7-response-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.ENGLISH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the C7 response document in Welsh', async () => {
    req.session.userCase = {
      ...mockUserCase,
      respondentDocuments: [
        {
          partyId: '1234',
          partyType: 'respondent',
          categoryId: DocumentCategory.RESPONDENT_C7_RESPONSE_TO_APPLICATION,
          uploadedBy: 'test user',
          uploadedDate: '01/01/2024',
          reviewedDate: '01/01/2024',
          documentLanguage: DOCUMENT_LANGUAGE.WELSH,
          document: {
            document_url: 'MOCK_DOCUMENT_URL',
            document_binary_url: 'MOCK_DOCUMENT_BINARY_URL',
            document_filename: 'MOCK_FILENAME',
            document_hash: null,
            category_id: DocumentCategory.RESPONDENT_C7_RESPONSE_TO_APPLICATION,
            document_creation_date: '01/01/2024',
          },
          documentWelsh: null,
        },
      ],
    };
    ((req.session.user = {
      id: '1234',
      idamId: '1234',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c7-response-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.WELSH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the C1A application document in Welsh', async () => {
    req.session.userCase = {
      ...mockUserCase,
      respondentDocuments: [
        {
          partyId: '1234',
          partyType: 'respondent',
          categoryId: DocumentCategory.RESPONDENT_C1A_RESPONSE_TO_APPLICATION,
          uploadedBy: 'test user',
          uploadedDate: '01/01/2024',
          reviewedDate: '01/01/2024',
          documentLanguage: DOCUMENT_LANGUAGE.WELSH,
          document: {
            document_url: 'MOCK_DOCUMENT_URL',
            document_binary_url: 'MOCK_DOCUMENT_BINARY_URL',
            document_filename: 'MOCK_FILENAME',
            document_hash: null,
            category_id: DocumentCategory.RESPONDENT_C1A_RESPONSE_TO_APPLICATION,
            document_creation_date: '01/01/2024',
          },
          documentWelsh: null,
        },
      ],
    };
    ((req.session.user = {
      id: '1234',
      idamId: '1234',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c1a-application-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.WELSH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the C1A application document in English', async () => {
    req.session.userCase = {
      ...mockUserCase,
      respondentDocuments: [
        {
          partyId: '1234',
          partyType: 'respondent',
          categoryId: DocumentCategory.RESPONDENT_C1A_RESPONSE_TO_APPLICATION,
          uploadedBy: 'test user',
          uploadedDate: '01/01/2024',
          reviewedDate: '01/01/2024',
          documentLanguage: DOCUMENT_LANGUAGE.ENGLISH,
          document: {
            document_url: 'MOCK_DOCUMENT_URL',
            document_binary_url: 'MOCK_DOCUMENT_BINARY_URL',
            document_filename: 'MOCK_FILENAME',
            document_hash: null,
            category_id: DocumentCategory.RESPONDENT_C1A_RESPONSE_TO_APPLICATION,
            document_creation_date: '01/01/2024',
          },
          documentWelsh: null,
        },
      ],
    };
    ((req.session.user = {
      id: '1234',
      idamId: '1234',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c1a-application-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.ENGLISH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the C1A response document in English', async () => {
    req.session.userCase = {
      ...mockUserCase,
      respondentDocuments: [
        {
          partyId: '1234',
          partyType: 'respondent',
          categoryId: DocumentCategory.RESPONDENT_RESPOND_TO_C1A,
          uploadedBy: 'test user',
          uploadedDate: '01/01/2024',
          reviewedDate: '01/01/2024',
          documentLanguage: DOCUMENT_LANGUAGE.ENGLISH,
          document: {
            document_url: 'MOCK_DOCUMENT_URL',
            document_binary_url: 'MOCK_DOCUMENT_BINARY_URL',
            document_filename: 'MOCK_FILENAME',
            document_hash: null,
            category_id: DocumentCategory.RESPONDENT_RESPOND_TO_C1A,
            document_creation_date: '01/01/2024',
          },
          documentWelsh: null,
        },
      ],
    };
    ((req.session.user = {
      id: '1234',
      idamId: '1234',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c1a-response-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.ENGLISH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
  test('should download the C1A response document in Welsh', async () => {
    req.session.userCase = {
      ...mockUserCase,
      respondentDocuments: [
        {
          partyId: '1234',
          partyType: 'respondent',
          categoryId: DocumentCategory.RESPONDENT_RESPOND_TO_C1A,
          uploadedBy: 'test user',
          uploadedDate: '01/01/2024',
          reviewedDate: '01/01/2024',
          documentLanguage: DOCUMENT_LANGUAGE.WELSH,
          document: {
            document_url: 'MOCK_DOCUMENT_URL',
            document_binary_url: 'MOCK_DOCUMENT_BINARY_URL',
            document_filename: 'MOCK_FILENAME',
            document_hash: null,
            category_id: DocumentCategory.RESPONDENT_RESPOND_TO_C1A,
            document_creation_date: '01/01/2024',
          },
          documentWelsh: null,
        },
      ],
    };
    ((req.session.user = {
      id: '1234',
      idamId: '1234',
      email: 'test@example.net',
    }),
      (req.params = {
        documentId: '',
        documentName: '',
        documentType: 'c1a-response-document',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.WELSH,
      }));
    await controller.download(req, res);
    expect(downloadDocumentMock).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });

  describe('content-type header handling', () => {
    beforeEach(() => {
      req.session.userCase = {
        ...mockUserCase,
        finalDocument: { document_url: 'documents/123', document_filename: 'test_file.pdf' },
      };
      req.params = {
        documentId: '123',
        documentName: 'test_file.pdf',
        documentType: '',
        forceDownload: '',
        language: DOCUMENT_LANGUAGE.ENGLISH,
      };
      req.session.user = {
        ...req.session.user,
        id: '1234',
      };
    });

    test('should set Content-Type when content-type header is a string', async () => {
      downloadDocumentMock.mockResolvedValueOnce({
        data: Buffer.from('document-bytes'),
        headers: {
          'content-type': 'application/pdf',
        },
      } as unknown as AxiosResponse);

      await controller.download(req, res);

      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(res.end).toHaveBeenCalledWith(Buffer.from('document-bytes'));
    });

    test('should set Content-Type using first array value when content-type header is an array', async () => {
      downloadDocumentMock.mockResolvedValueOnce({
        data: Buffer.from('document-bytes'),
        headers: {
          'content-type': ['application/pdf', 'text/plain'],
        },
      } as unknown as AxiosResponse);

      await controller.download(req, res);

      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(res.end).toHaveBeenCalledWith(Buffer.from('document-bytes'));
    });

    test('should not set Content-Type when content-type header is missing', async () => {
      downloadDocumentMock.mockResolvedValueOnce({
        data: Buffer.from('document-bytes'),
        headers: {
          'user-id': 'userId',
        },
      } as unknown as AxiosResponse);

      await controller.download(req, res);

      expect(res.setHeader).not.toHaveBeenCalledWith('Content-Type', expect.anything());
      expect(res.end).toHaveBeenCalledWith(Buffer.from('document-bytes'));
    });
  });
});
