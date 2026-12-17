import autobind from 'autobind-decorator';
import { Response } from 'express';
import _ from 'lodash';

import { CosApiClient } from '../../../../app/case/CosApiClient';
import { CaseWithId } from '../../../../app/case/case';
import { PartyType } from '../../../../app/case/definition';
import { AppRequest, UserDetails } from '../../../../app/controller/AppRequest';
import { AnyObject } from '../../../../app/controller/PostController';
import { getCasePartyType } from '../../../prl-cases/dashboard/utils';
import { DocumentCategory } from '../definitions';
import { DOCUMENT_LANGUAGE, deTransformFileName, transformFileName } from '../download/utils';

type DocumentReference = {
  document_url: string;
  document_filename: string;
};

type DocumentAccess = {
  found: boolean;
  fileName?: string;
  ownerPartyType?: PartyType;
};

@autobind
export default class DownloadDocumentController {
  private getDocumentMeta(
    documentType: string,
    caseData: CaseWithId,
    userDetails: UserDetails,
    language: string
  ): { documentId: string; documentName: string } {
    let documentReference;

    switch (documentType) {
      case 'c100-application':
        if (language === DOCUMENT_LANGUAGE.ENGLISH) {
          documentReference = caseData?.finalDocument ?? caseData.c100DraftDoc;
        } else {
          documentReference = caseData.finalWelshDocument ?? caseData.c100DraftDocWelsh;
        }
        break;

      case 'fl401-application':
      case 'cada-document':
        documentReference =
          language === DOCUMENT_LANGUAGE.ENGLISH ? caseData?.finalDocument : caseData.finalWelshDocument;
        break;
      case 'aoh-document':
        documentReference = language === DOCUMENT_LANGUAGE.ENGLISH ? caseData?.c1ADocument : caseData.c1AWelshDocument;
        break;
      case 'c7-response-document':
        documentReference = caseData?.respondentDocuments?.find(
          doc =>
            doc.partyId === userDetails.id &&
            doc.categoryId === DocumentCategory.RESPONDENT_C7_RESPONSE_TO_APPLICATION &&
            doc.documentLanguage === language
        )?.document;
        break;
      case 'c1a-application-document':
        documentReference = caseData?.respondentDocuments?.find(
          doc =>
            doc.partyId === userDetails.id &&
            doc.categoryId === DocumentCategory.RESPONDENT_C1A_RESPONSE_TO_APPLICATION &&
            doc.documentLanguage === language
        )?.document;
        break;
      case 'c1a-response-document':
        documentReference = caseData?.respondentDocuments?.find(
          doc =>
            doc.partyId === userDetails.id &&
            doc.categoryId === DocumentCategory.RESPONDENT_RESPOND_TO_C1A &&
            doc.documentLanguage === language
        )?.document;
        break;
    }
    const documentId = documentReference
      ? documentReference.document_url.substring(documentReference!.document_url.lastIndexOf('/') + 1)
      : '';
    const documentName = _.get(documentReference, 'document_filename', '');

    return {
      documentId,
      documentName: transformFileName(documentName),
    };
  }

  public async download(req: AppRequest<AnyObject>, res: Response): Promise<void> {
    // eslint-disable-next-line prefer-const
    let { documentId, documentName, documentType, forceDownload, language } = req.params;

    try {
      if (documentType) {
        const documentMeta = this.getDocumentMeta(documentType, req.session.userCase, req.session.user, language);
        documentId = documentMeta.documentId;
        documentName = documentMeta.documentName;
      }

      const loggedInPartyType = getCasePartyType(req.session.userCase, req.session.user.id);

      if (req.params.partyType && req.params.partyType !== loggedInPartyType) {
        req.locals.logger.warn(
          `Blocked document download due to partyType mismatch. routePartyType=${req.params.partyType}, userPartyType=${loggedInPartyType}, caseId=${req.session.userCase?.id}`
        );
        res.status(403).send('Forbidden');
        return;
      }

      const access = this.findDocumentAccess(req.session.userCase, documentId);

      if (!access.found) {
        req.locals.logger.warn(
          `Blocked document download for unknown documentId=${documentId} on caseId=${req.session.userCase?.id}`
        );
        res.status(403).send('Forbidden');
        return;
      }

      const trustedDocumentName = access.fileName ?? (documentName ? deTransformFileName(documentName) : '');

      if (access.fileName) {
        documentName = transformFileName(access.fileName);
      }

      if (
        this.isConfidentialFileName(trustedDocumentName) &&
        access.ownerPartyType &&
        access.ownerPartyType !== loggedInPartyType
      ) {
        req.locals.logger.warn(
          `Blocked confidential document download. documentId=${documentId}, ownerPartyType=${access.ownerPartyType}, userPartyType=${loggedInPartyType}, caseId=${req.session.userCase?.id}`
        );
        res.status(403).send('Forbidden');
        return;
      }

      const document = await new CosApiClient(req.session.user.accessToken, req.locals.logger).downloadDocument(
        documentId,
        req.session.user.id
      );
      const contentType = document.headers?.['content-type'];

      if (typeof contentType === 'string') {
        res.setHeader('Content-Type', contentType);
      } else if (Array.isArray(contentType) && contentType.length > 0) {
        res.setHeader('Content-Type', contentType[0]);
      }
      res.setHeader(
        'Content-Disposition',
        `${forceDownload === 'forceDownload' ? 'attachment' : 'inline'}; filename=${deTransformFileName(documentName)};` //check with vivek
      );
      res.end(document.data);
    } catch (error) {
      req.locals.logger.error(`Error occured, cannot download the document. ${error.response.status}`);
      req.locals.logger.info(
        'documentId, documentName, documentType ',
        `${documentId}, ${documentName}, ${documentType}`
      );
      throw new Error('Error occured, cannot download the document.');
    }
  }

  private isConfidentialFileName(name?: string): boolean {
    return !!name && name.toLowerCase().startsWith('confidential_');
  }

  private getDocumentIdFromUrl(documentUrl?: string): string {
    return documentUrl ? documentUrl.substring(documentUrl.lastIndexOf('/') + 1) : '';
  }

  private isDocumentReference(value: unknown): value is DocumentReference {
    return !!value && typeof value === 'object' && 'document_url' in value && 'document_filename' in value;
  }

  private findMatchingAccess(
    documentId: string,
    references: unknown[],
    ownerPartyType?: PartyType
  ): DocumentAccess | undefined {
    const matchedRef = references.find(
      ref => this.isDocumentReference(ref) && this.getDocumentIdFromUrl(ref.document_url) === documentId
    ) as DocumentReference | undefined;

    return matchedRef
      ? {
          found: true,
          fileName: matchedRef.document_filename,
          ownerPartyType,
        }
      : undefined;
  }

  private findAccessInPartyDocuments(
    documentId: string,
    documents: { document?: unknown; documentWelsh?: unknown; partyType?: PartyType }[]
  ): DocumentAccess | undefined {
    for (const doc of documents) {
      const access = this.findMatchingAccess(documentId, [doc.document, doc.documentWelsh], doc.partyType);
      if (access) {
        return access;
      }
    }

    return undefined;
  }

  private findAccessInApplicationPacks(caseData: CaseWithId, documentId: string): DocumentAccess | undefined {
    for (const pack of caseData.citizenApplicationPacks ?? []) {
      const access = this.findMatchingAccess(
        documentId,
        [...(pack.applicantSoaPack ?? []), ...(pack.respondentSoaPack ?? []), pack.document, pack.documentWelsh],
        pack.partyType
      );

      if (access) {
        return access;
      }
    }

    return undefined;
  }

  private findAccessInOrderCollection(caseData: CaseWithId, documentId: string): DocumentAccess | undefined {
    for (const order of caseData.orderCollection ?? []) {
      const access = this.findMatchingAccess(documentId, [order?.value?.orderDocument]);
      if (access) {
        return access;
      }
    }

    return undefined;
  }

  private findAccessInDirectReferences(caseData: CaseWithId, documentId: string): DocumentAccess | undefined {
    return this.findMatchingAccess(documentId, [
      caseData.finalDocument,
      caseData.finalWelshDocument,
      caseData.c100DraftDoc,
      caseData.c100DraftDocWelsh,
      caseData.c1ADocument,
      caseData.c1AWelshDocument,
    ]);
  }

  private findDocumentAccess(caseData: CaseWithId, documentId: string): DocumentAccess {
    if (!documentId) {
      return { found: false };
    }

    const partyDocs = [
      ...(caseData.applicantDocuments ?? []),
      ...(caseData.respondentDocuments ?? []),
      ...(caseData.citizenOtherDocuments ?? []),
    ];

    const accessChecks = [
      () => this.findAccessInPartyDocuments(documentId, partyDocs),
      () => this.findAccessInPartyDocuments(documentId, caseData.citizenOrders ?? []),
      () => this.findAccessInApplicationPacks(caseData, documentId),
      () => this.findAccessInOrderCollection(caseData, documentId),
      () => this.findAccessInDirectReferences(caseData, documentId),
    ];

    for (const check of accessChecks) {
      const access = check();
      if (access) {
        return access;
      }
    }

    return { found: false };
  }
}
