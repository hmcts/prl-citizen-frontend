import autobind from 'autobind-decorator';
import type { Response } from 'express';

import { sendDocument } from '../../steps/common/documents/download/utils';
import { getPartyDetails } from '../../steps/tasklistresponse/utils';
import { CosApiClient } from '../case/CosApiClient';

import type { AppRequest } from './AppRequest';

@autobind
export class RespondentSubmitResponseController {
  public async generateAndDownloadC7ResponseDraftDocument(req: AppRequest, res: Response): Promise<void> {
    const partyDetails = getPartyDetails(req.session.userCase, req.session.user.id);
    if (!partyDetails?.partyId) {
      res.status(403).send('Forbidden');
      return;
    }

    const client = new CosApiClient(req.session.user.accessToken, req.locals.logger);
    const draft = await client.generateC7DraftDocument(
      req.session.userCase.id,
      partyDetails.partyId,
      req.params.language === 'cy'
    );
    const documentId = draft.document_url?.split('/').pop();
    if (!documentId || !draft.document_filename) {
      throw new Error('Incomplete C7 draft document');
    }

    const document = await client.downloadDocument(documentId, req.session.user.id);
    sendDocument(res, document, draft.document_filename, true);
  }
}
