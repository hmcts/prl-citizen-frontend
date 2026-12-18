import languageAssertions from '../../../../../../test/unit/utils/languageAssertions';
import { DocType, PartyType } from '../../../../../app/case/definition';
import { FormContent, FormFields, LanguageLookup } from '../../../../../app/form/Form';
import { atLeastOneFieldIsChecked } from '../../../../../app/form/validation';
import { CommonContent, generatePageContent } from '../../../../common/common.content';
import { interpolate } from '../../../string-parser';
import { UploadDocumentCategory } from '../../definitions';

import { generateContent } from './content';

const en = {
  positionStatements: 'Position statement',
  witnessStatements: 'Witness statement',
  declaration: 'I believe that the facts stated in these documents are true',
  consent: 'This confirms that the information you are submitting is true and accurate, to the best of your knowledge.',
  submitButtonText: 'Submit',
  uploadDocumentFileUpload: 'Your documents',
  removeDocument: 'Remove',
  statementTextAreaUploadText: 'You can submit {positionOrWitness} statement by either:',
  yourPosition: 'your position',
  aWitness: 'a witness',
  textAreaDocBulletPoint1: 'using the text box to write {statement}',
  textAreaDocBulletPoint2: '{uploading} statement as a document',
  uploadingYour: 'uploading your',
  uploadingThe: 'uploading the',
  yourStatement: 'your statement',
  theStatement: 'the statement',
  yourStatement2: 'your statement',
  theStatement2: 'the statement',
  alsoUploadDocumentsPositionStatement: 'You can also upload documents and other files to support your statement.',
  alsoUploadDocumentsWitnessStatement:
    'You can also upload documents and other files to support the witness statement.',
  textAreaDocUploadText1: 'Write {docCategoryText}',
  textAreaDocUploadText2:
    'Enter the statement in the box or upload your statement as a file. You can also use this text box to describe the files you are uploading.',
  textAreaDocUploadText3:
    'Upload your statement as a file or write your statement in the text box. You can also use the text box to describe the files you are uploading.',
  textAreaSaveText: "Select 'Save', to save your text as a document in this page. You can remove it if you need to.",
  save: 'Save',
  uploadFileTitle: 'Upload files',
  positionOrWitnessStatementUploadText1:
    "If you are uploading documents or other files, name the files clearly. For example, 'Letter from school', '{docCategory}'.",
  positionOrWitnessStatementUploadText2: 'Files must be in the format JPG, BMP, PNG, TIF, PDF, DOC or DOCX.',
  uplodFileText1:
    'If you are uploading documents from a computer, name the files clearly. For example, letter-from-school.doc.',
  uplodFileText2: 'Files must end with JPG, BMP, PNG,TIF, PDF, DOC or DOCX and have a maximum size of 20mb.',
  uplodFileText3: 'How to take a picture of a document on your phone and upload it',
  uplodFileText4: 'Place your document on a flat surface in a well-lit room. Use a flash if you need to.',
  uplodFileText5: 'Take a picture of the whole document. You should be able to see its edges.',
  uplodFileText6: 'Check you can read all the writing, including the handwriting.',
  uplodFileText7: 'Email or send the photo or scan to the device you are using now.',
  uplodFileText8: 'Upload it here.',
  uploadFileHeading: 'Upload a file',
  uploadFileButtontext: 'Upload file',
  uploadFileText9:
    "When naming your files you must include which party the document relates to, the type of document, for example 'witness statement', and the date of submission.",
  uploadFileText10: "For example, 'PartyName Witness Statement 16.01.25'",
  uploadFileText11:
    'This is important to make sure that you and the court can keep track of the documents in your case. If you do not use this format, the court may need to change the filenames.',
  uploadFileText12: 'Uploading multiple files from a computer',
  uploadFileText13:
    "To upload multiple files select the first one, then hold down the 'Ctrl' key (or 'Command' key for Apple computers) and select the other files.",
  filesAddedHeading: 'Files added',
  chooseFile: 'Choose files',
  dropFile: 'Drag and drop files here or',
  statementOfTruth: 'Statement of truth',
  warning: 'Warning',
  warningText:
    'Proceedings for contempt of court may be brought against anyone who makes, or causes to be made, a false statement verified by a statement of truth without an honest belief in its truth.',
  the: 'the ',
  your: 'your ',
  subtitle: 'You can upload any files you feel are relevant to your case or that a judge should be aware of.',
  maximumUploadedFilesText: 'You can upload a maximum of 20 files.',
  beforeUploadingHeading: 'Before you upload your files',
  errors: {
    title: 'There is a problem',
    declarationCheck: {
      required: 'Tick the box to confirm you believe the facts stated in this application are true.',
    },
    uploadDocumentFileUpload: {
      multipleFiles: 'You can upload only one document.',
      maxDocumentsReached: 'You can upload a maximum of 20 files.',
      noFile: 'Upload a file.',
      noStatementOrFile: 'Enter {statement} as text or upload {statement} as a file.',
      filenameTooLong: 'File names must be 250 characters or less.',
      wrongFileExtension: 'Only JPG, BMP, PNG, TIF, PDF, DOC or DOCX files are allowed.',
      fileTooLarge: 'Files must be under 20MB.',
      uploadError: 'Document could not be uploaded.',
      deleteError: 'Document could not be deleted.',
    },
  },
};

const cy: typeof en = {
  positionStatements: 'Datganiadau safbwynt',
  witnessStatements: 'Datganiadau tyst',
  declaration: 'Credaf fod y ffeithiau a nodir yn y dogfennau hyn yn wir',
  consent:
    'Mae hyn yn cadarnhau bod yr wybodaeth yr ydych yn ei chyflwyno yn wir ac yn gywir, hyd eithaf eich gwybodaeth.',
  submitButtonText: 'Cyflwyno',
  uploadDocumentFileUpload: 'Eich dogfennau',
  removeDocument: 'Dileu',
  statementTextAreaUploadText: 'Gallwch gyflwyno {positionOrWitness} un ai:',
  yourPosition: 'eich datganiad safbwynt',
  aWitness: 'datganiad tyst',
  textAreaDocBulletPoint1: 'trwy ddefnyddio’r blwch testun i ysgrifennu{statement}',
  textAreaDocBulletPoint2: '{uploading} datganiad fel dogfen',
  uploadingYour: 'uwchlwytho eich',
  uploadingThe: 'uwchlwytho’r',
  yourStatement: '’ch datganiad',
  theStatement: '’r datganiad',
  yourStatement2: 'eich datganiad',
  theStatement2: 'y datganiad',
  alsoUploadDocumentsPositionStatement: 'Gallwch hefyd uwchlwytho dogfennau a ffeiliau eraill i gefnogi’ch datganiad.',
  alsoUploadDocumentsWitnessStatement:
    'Gallwch hefyd uwchlwytho dogfennau a ffeiliau eraill i gefnogi’r datganiad tyst.',
  textAreaDocUploadText1: 'Ysgrifennwch {docCategoryText}',
  textAreaDocUploadText2:
    "Nodwch y datganiad yn y blwch, neu lanlwythwch eich datganiad fel ffeil. Gallwch hefyd ddefnyddio'r blwch testun i ddisgrifio'r ffeiliau rydych chi'n eu huwchlwytho.",
  textAreaDocUploadText3:
    "Llwythwch eich datganiad i fyny fel ffeil neu ysgrifennwch eich datganiad yn y blwch testun. Gallwch hefyd ddefnyddio'r blwch testun i ddisgrifio'r ffeiliau rydych chi'n eu huwchlwytho.",
  textAreaSaveText:
    "Dewiswch 'Cadw' i gadw eich testun fel dogfen ar y dudalen hon. Gallwch ei ddileu os oes arnoch angen.",
  save: 'Cadw',
  uploadFileTitle: 'Uwchlwytho ffeiliau',
  positionOrWitnessStatementUploadText1:
    "Os ydych yn uwchlwytho dogfennau zip neu ffeiliau eraill, rhowch enwau clir i’r ffeiliau. Er enghraifft, ‘Llythyr gan yr ysgol’, '{docCategory}'.",
  positionOrWitnessStatementUploadText2: 'Rhaid i ffeiliau fod mewn fformat JPG, BMP, PNG, TIF, PDF, DOC neu DOCX.',
  uplodFileText1:
    'Os ydych chi’n llwytho dogfennau o gyfrifiadur, rhowch enwau clir i’r ffeiliau. Er enghraifft, llythyr-gan-yr-ysgol.doc.',
  uplodFileText2:
    'Rhaid i ffeiliau fod ar ffurf JPG, BMP, PNG, TIF, PDF, DOC neu DOCX a bod yn uchafswm o 20mb o ran maint.',
  uplodFileText3: 'Sut i dynnu llun o ddogfen ar eich ffôn a’i lwytho',
  uplodFileText4:
    'Rhowch eich dogfen ar rywbeth gwastad mewn ystafell sydd â digon o olau. Defnyddiwch fflach y camera os bydd angen.',
  uplodFileText5: "Tynnwch lun o’r ddogfen gyfan. Dylech allu gweld corneli'r ddogfen.",
  uplodFileText6: 'Gwiriwch eich bod yn gallu gweld yr ysgrifen i gyd, gan gynnwys y llawysgrifen.',
  uplodFileText7: 'Anfonwch y llun trwy e-bost neu sganiwch y ddogfen i’r ddyfais rydych yn ei defnyddio nawr.',
  uplodFileText8: 'Llwythwch y ffeil yma.',
  uploadFileHeading: 'Llwytho ffeil',
  uploadFileButtontext: 'Llwytho ffeil i fyny',
  uploadFileText9:
    "Wrth enwi eich ffeiliau, rhaid i chi gynnwys pa barti mae'r ddogfen yn ymwneud â nhw, y math o ddogfen, er enghraifft, datganiad tyst, a'r dyddiad cyflwyno.",
  uploadFileText10: "Er enghraifft, 'Datganiad Tyst -Enw'r Parti 16.01.25'",
  uploadFileText11:
    "Mae hyn yn bwysig i sicrhau eich bod chi a'r llys yn gallu olrhain y dogfennau yn eich achos. Os na fyddwch yn defnyddio'r fformat hwn, efallai y bydd yn rhaid i'r llys newid enwau'r ffeiliau.",
  uploadFileText12: 'Uwchlwytho ffeiliau o gyfrifiadur',
  uploadFileText13:
    "I uwchlwytho ffeiliau lluosog, dewiswch yr un cyntaf, yna daliwch y botwm 'Ctrl' (neu allwedd 'Command' ar gyfer cyfrifiaduron Apple) a dewiswch y ffeiliau eraill.",
  filesAddedHeading: "Ffeiliau wedi'u hychwanegu",
  chooseFile: 'Dewis ffeiliau',
  dropFile: 'Llusgo a gollwng ffeiliau yma neu',
  statementOfTruth: 'Datganiad Gwirionedd',
  warning: 'Rhybudd',
  warningText:
    'Gellir dwyn achos dirmyg llys yn erbyn unrhyw un sy’n gwneud datganiad anwir, neu sy’n achosi i ddatganiad anwir gael ei wneud mewn dogfen a ddilysir gan ddatganiad gwirionedd heb gredu’n onest ei fod yn wir.',
  the: 'y ',
  your: 'eich ',
  subtitle:
    "Gallwch uwchlwytho unrhyw ffeiliau rydych chi'n teimlo sy'n berthnasol i'ch achos neu y dylai barnwr fod yn ymwybodol ohonynt.",
  maximumUploadedFilesText: 'Gallwch uwchlwytho uchafswm o 20 ffeil.',
  beforeUploadingHeading: "Cyn i chi uwchlwytho eich ffeiliau'",
  errors: {
    title: 'Mae yna broblem',
    declarationCheck: {
      required: 'Ticiwch y blwch i gadarnhau eich bod yn credu bod y ffeithiau a nodir yn y cais hwn yn wir',
    },
    uploadDocumentFileUpload: {
      multipleFiles: 'Gallwch uwchlwytho un dogfen yn unig',
      maxDocumentsReached: 'Gallwch uwchlwytho uchafswm o 20 ffeil.',
      noFile: 'Uwchlwytho ffeil',
      noStatementOrFile: 'Rhowch {statement} neu llwythwch ffeil.',
      filenameTooLong: 'Rhaid i enwau ffeiliau fod yn 250 nod neu lai.',
      wrongFileExtension: "Dim ond ffeiliau JPG, BMP, PNG, TIF, PDF, DOC neu DOCX sy'n cael eu caniatáu.",
      fileTooLarge: 'Rhaid i ffeiliau fod o dan 20MB.',
      uploadError: 'Ni ellir uwchlwytho’r ddogfen.',
      deleteError: "Ni ellir dileu'r ddogfen",
    },
  },
};

jest.mock('../../../../../app/form/validation');
/* eslint-disable @typescript-eslint/ban-types */
describe('documents > upload > upload-your-documents > content', () => {
  const commonContent = {
    language: 'en',
    additionalData: {
      req: {
        params: {
          docCategory: UploadDocumentCategory.DRUG_ALCOHOL_TESTS,
          docType: DocType.DRUG_ALCOHOL_TESTS,
          partyType: 'applicant' as PartyType,
        },
      },
    },
  } as unknown as CommonContent;
  commonContent.additionalData = {
    req: {
      session: {
        userCase: {
          id: '123',
          caseTypeOfApplication: 'C100',
        },
      },
      params: {
        docCategory: UploadDocumentCategory.DRUG_ALCOHOL_TESTS,
        docType: DocType.DRUG_ALCOHOL_TESTS,
        partyType: 'applicant' as PartyType,
      },
    },
  };
  let generatedContent;
  let form;
  let fields;
  beforeEach(() => {
    generatedContent = generateContent(commonContent);
    form = generatedContent.form as FormContent;
    fields = form.fields as FormFields;
  });

  // eslint-disable-next-line jest/expect-expect
  test('should return correct english content Data', () => {
    languageAssertions(
      'en',
      {
        ...en,
        textAreaDocUploadText1: interpolate(en.textAreaDocUploadText1, {
          docCategoryText: en.the + 'drug and alcohol tests (toxicology)',
        }),
        errors: {
          ...en.errors,
          uploadDocumentFileUpload: {
            ...en.errors.uploadDocumentFileUpload,
            noStatementOrFile: interpolate(en.errors.uploadDocumentFileUpload.noStatementOrFile, {
              statement: en.theStatement2,
            }),
          },
        },
      },
      () => generateContent(commonContent)
    );
  });

  // eslint-disable-next-line jest/expect-expect
  test('should return correct welsh content', () => {
    languageAssertions(
      'cy',
      {
        ...cy,
        textAreaDocUploadText1: interpolate(cy.textAreaDocUploadText1, {
          docCategoryText: cy.the + 'profion cyffuriau ac alcohol (tocsicoleg)',
        }),
        errors: {
          ...cy.errors,
          uploadDocumentFileUpload: {
            ...cy.errors.uploadDocumentFileUpload,
            noStatementOrFile: interpolate(cy.errors.uploadDocumentFileUpload.noStatementOrFile, {
              statement: cy.theStatement2,
            }),
          },
        },
      },
      () => generateContent({ ...commonContent, language: 'cy' })
    );
  });

  test('should contain correct cancel link', () => {
    expect(form.link.text(generatePageContent({ language: 'en' }))).toBe('Cancel');
    expect(form.link.href).toBe('/case/123');
  });

  test('should contain continue button', () => {
    expect((form.onlyContinue?.text as Function)(generatedContent)).toBe('Submit');
  });

  test('should contain continue checkboxes', () => {
    const declarationCheckFields = fields.declarationCheck;
    expect(declarationCheckFields.type).toBe('checkboxes');
    expect(declarationCheckFields.labelHidden).toBe(true);
    expect((declarationCheckFields.label as LanguageLookup)(generatedContent)).toBe(en.statementOfTruth);
    expect(declarationCheckFields.values[0].value).toBe('declaration');
    expect((declarationCheckFields.values[0].label as Function)(generatedContent)).toBe(en.declaration);
    expect(declarationCheckFields.validator).toBe(atLeastOneFieldIsChecked);

    const consentConfirmFields = fields.consentConfirm;
    expect(consentConfirmFields.type).toBe('label');
    expect((consentConfirmFields.label as Function)(generatedContent)).toBe(en.consent);
  });

  test('generateContent should return correct details', () => {
    commonContent.additionalData!.req.session = {
      ...commonContent.additionalData!.req.session,
      errors: [{ errorType: 'noStatementOrFile', propertyName: 'uploadDocumentFileUpload' }],
    };
    commonContent.userCase = {
      ...commonContent.userCase,
      applicantUploadFiles: [
        {
          document_url: 'MOCK_URL',
          document_binary_url: 'MOCK_BINARY_URL',
          document_filename: 'MOCK_FILENAME',
          document_hash: 'MOCK_HASH',
          document_creation_date: 'MOCK_DATE',
        },
        {
          document_url: 'MOCK_URL2',
          document_binary_url: 'MOCK_BINARY_URL2',
          document_filename: 'MOCK_FILENAME2',
          document_hash: 'MOCK_HASH2',
          document_creation_date: 'MOCK_DATE2',
        },
      ],
    };
    const content = generateContent(commonContent);
    expect(content.filesUploaded).toStrictEqual([
      {
        document_binary_url: 'MOCK_BINARY_URL',
        document_creation_date: 'MOCK_DATE',
        document_filename: 'MOCK_FILENAME',
        document_hash: 'MOCK_HASH',
        document_url: 'MOCK_URL',
        id: 'MOCK_URL',
      },
      {
        document_binary_url: 'MOCK_BINARY_URL2',
        document_creation_date: 'MOCK_DATE2',
        document_filename: 'MOCK_FILENAME2',
        document_hash: 'MOCK_HASH2',
        document_url: 'MOCK_URL2',
        id: 'MOCK_URL2',
      },
    ]);
    expect(content.errorMessage).toBe('Enter the statement as text or upload the statement as a file.');
    expect(content.docCategory).toBe('drug-and-alcohol-tests');
  });

  test('should get correct title for position statements', () => {
    const positionStatementContent = {
      language: 'en',
      additionalData: {
        req: {
          session: {
            userCase: {
              id: '123',
              caseTypeOfApplication: 'C100',
            },
          },
          params: {
            docCategory: UploadDocumentCategory.POSITION_STATEMENTS,
            docType: DocType.POSITION_STATEMENTS,
            partyType: 'applicant' as PartyType,
          },
        },
      },
    } as unknown as CommonContent;
    const content = generateContent(positionStatementContent);
    expect(content.title).toBe('Position statement');
  });

  test('should get correct title for witness statements', () => {
    const positionStatementContent = {
      language: 'en',
      additionalData: {
        req: {
          session: {
            userCase: {
              id: '123',
              caseTypeOfApplication: 'C100',
            },
          },
          params: {
            docCategory: UploadDocumentCategory.WITNESS_STATEMENTS,
            docType: DocType.YOUR_WITNESS_STATEMENTS,
            partyType: 'applicant' as PartyType,
          },
        },
      },
    } as unknown as CommonContent;
    const content = generateContent(positionStatementContent);
    expect(content.title).toBe('Witness statement');
  });
});
/* eslint-enable @typescript-eslint/ban-types */
