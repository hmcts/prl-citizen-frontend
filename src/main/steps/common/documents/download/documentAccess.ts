import { CaseWithId } from '../../../../app/case/case';
import { PartyType } from '../../../../app/case/definition';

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

export function getDocumentAccess(
  data: CaseWithId,
  id: string,
  party: PartyType,
  routeParty?: string,
  fallbackName = ''
): Decision {
  if (routeParty && routeParty !== party) {
    return { reason: 'party mismatch' };
  }
  if (id) {
    for (const { owner, refs } of documentGroups(data)) {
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
