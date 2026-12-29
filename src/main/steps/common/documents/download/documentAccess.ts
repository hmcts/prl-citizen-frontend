import { CaseWithId } from '../../../../app/case/case';
import { CaseType, Document, PartyType, State } from '../../../../app/case/definition';
import type { AppSession } from '../../../../app/controller/AppRequest';
import { getPartyDetails } from '../../../tasklistresponse/utils';

type Decision = { fileName: string } | { reason: 'party mismatch' | 'unknown document' | 'confidential document' };

function* documentGroups(data: CaseWithId) {
  for (const docs of [
    data.applicantDocuments,
    data.respondentDocuments,
    data.citizenOtherDocuments,
    data.citizenOrders,
  ]) {
    for (const doc of docs ?? []) {
      yield { owner: doc.partyType, refs: [doc.document, doc.documentWelsh] };
    }
  }
  for (const pack of data.citizenApplicationPacks ?? []) {
    yield {
      owner: pack.partyType,
      refs: [...(pack.applicantSoaPack ?? []), ...(pack.respondentSoaPack ?? []), pack.document, pack.documentWelsh],
    };
  }
  for (const order of data.orderCollection ?? []) {
    yield { owner: undefined, refs: [order?.value?.orderDocument] };
  }
  yield {
    owner: undefined,
    refs: [
      data.finalDocument,
      data.finalWelshDocument,
      data.c100DraftDoc,
      data.c100DraftDocWelsh,
      data.c1ADocument,
      data.c1AWelshDocument,
    ],
  };
}

function getC8Access(session: AppSession, id: string, party: PartyType): Decision | undefined {
  const { userCase: data, user, c8Upload, c100DraftEditor } = session;
  const denied: Decision = { reason: 'confidential document' };
  const form = data.refugeDocument;
  if (form?.document_url?.split('/').pop() === id) {
    if (!user.id || !data.id || !form.document_filename) {
      return denied;
    }
    const uploaded =
      c8Upload?.caseId === data.id && c8Upload.userId === user.id && c8Upload.documentUrl === form.document_url;
    const owner = getPartyDetails(data, user.id);
    const saved =
      owner?.user?.idamId === user.id && owner.refugeConfidentialityC8Form?.document_url === form.document_url;
    return uploaded || saved ? { fileName: form.document_filename } : denied;
  }

  const matches = (person: { refugeConfidentialityC8Form?: Document }) =>
    person.refugeConfidentialityC8Form?.document_url?.split('/').pop() === id;
  const person = data.appl_allApplicants?.find(matches) ?? data.oprs_otherPersons?.find(matches);
  if (!person) {
    return;
  }

  const fileName = person.refugeConfidentialityC8Form?.document_filename;
  const canEdit =
    data.caseTypeOfApplication === CaseType.C100 &&
    (data.state === State.CASE_DRAFT || data.state === State.AWAITING_SUBMISSION_TO_HMCTS) &&
    party === PartyType.APPLICANT &&
    data.caseId &&
    c100DraftEditor?.caseId === data.caseId &&
    user.id &&
    c100DraftEditor.userId === user.id;
  return canEdit && fileName ? { fileName } : denied;
}

export function getDocumentAccess(
  session: AppSession,
  id: string,
  party: PartyType,
  routeParty?: string,
  fallbackName = ''
): Decision {
  if (routeParty && routeParty !== party) {
    return { reason: 'party mismatch' };
  }
  if (id) {
    const c8 = getC8Access(session, id, party);
    if (c8) {
      return c8;
    }
    for (const { owner, refs } of documentGroups(session.userCase)) {
      const ref = [...refs].find(
        doc => doc && typeof doc === 'object' && 'document_filename' in doc && doc.document_url?.split('/').pop() === id
      );
      if (ref) {
        const fileName = ref.document_filename || fallbackName;
        if (owner && owner !== party && /^confidential_/i.test(fileName)) {
          return { reason: 'confidential document' };
        }
        return { fileName };
      }
    }
  }
  return { reason: 'unknown document' };
}
