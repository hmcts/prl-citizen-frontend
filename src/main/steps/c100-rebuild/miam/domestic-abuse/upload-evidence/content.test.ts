import languageAssertions from '../../../../../../test/unit/utils/languageAssertions';
import { FormContent, LanguageLookup } from '../../../../../app/form/Form';
import { CommonContent, generatePageContent } from '../../../../common/common.content';

import { generateContent } from './content';

jest.mock('../../../../../app/form/validation');

const en = {
  caption: 'MIAM exemptions',
  title: 'Upload evidence of domestic abuse (optional)',
  subtitle: 'You can upload any files you feel are relevant to your case or that a judge should be aware of.',
  uploadDocumentsTitle: 'Upload your documents',
  uploadEvidencePanelTitle: 'Take a picture of a document on your phone and upload it',
  uploadEvidenceRequirements: [
    'Place your document on a flat service in a well-lit room. Use a flash if you need to.',
    'Take a picture of the whole document. You should be able to see its edges.',
    'Check you can read all the writing, including the handwriting.',
    'Email or send the photo or scan to the device you are using now.',
    'Upload it here.',
  ],
  uploadButton: 'Upload file',
  uploadFileTitle: 'Upload files',
  noFiles: 'No files uploaded',
  remove: 'Remove',
  maximumUploadedFilesText: 'You can upload a maximum of 20 files.',
  beforeUploadingHeading: 'Before you upload your files',
  uploadFileText1:
    "When naming your files you must include which party the document relates to, the type of document, for example 'witness statement', and the date of submission.",
  uploadFileText2: "For example, 'PartyName Witness Statement 16.01.25'",
  uploadFileText3:
    'This is important to make sure that you and the court can keep track of the documents in your case. If you do not use this format, the court may need to change the filenames.',
  uploadFileText4: 'Uploading multiple files from a computer',
  uploadFileText5:
    "To upload multiple files select the first one, then hold down the 'Ctrl' key (or 'Command' key for Apple computers) and select the other files.",
  filesAddedHeading: 'Files added',
  chooseFile: 'Choose files',
  dropFile: 'Drag and drop files here or',
  errors: {
    title: 'There is a problem',
    miam_domesticAbuseEvidenceDocs: {
      maxDocumentsReached: 'You can upload a maximum of 20 files.',
      wrongFileExtension: 'Only JPG, JPEG, BMP, PNG, TIF, PDF, DOC or DOCX files are allowed.',
      filenameTooLong: 'File names must be 250 characters or less.',
      fileTooLarge: 'Files must be under 20MB.',
      uploadError: 'Document could not be uploaded',
      deleteError: 'Document could not be deleted',
      noFile: 'Upload a file.',
    },
  },
};

const cy = {
  caption: 'Esemptiadau MIAM',
  title: 'Uwchlwytho tystiolaeth o gam-drin domestig (dewisol)',
  subtitle:
    "Gallwch uwchlwytho unrhyw ffeiliau rydych chi'n teimlo sy'n berthnasol i'ch achos neu y dylai barnwr fod yn ymwybodol ohonynt.",
  uploadDocumentsTitle: 'Uwchlwythwch eich dogfennau',
  uploadEvidencePanelTitle: 'Tynnu llun o ddogfen ar eich ffôn a’i uwchlwytho',
  uploadEvidenceRequirements: [
    'Rhowch eich dogfen ar rywbeth gwastad mewn ystafell sydd â digon o olau. Defnyddiwch fflach y camera os bydd angen.',
    "Tynnwch lun o’r ddogfen gyfan. Dylech allu gweld corneli'r ddogfen.",
    'Gwiriwch eich bod yn gallu gweld yr ysgrifen i gyd, gan gynnwys y llawysgrifen.',
    'Anfonwch y llun trwy e-bost neu sganiwch y ddogfen i’r ddyfais rydych yn ei defnyddio nawr.',
    'Llwythwch y ffeil yma',
  ],
  maximumUploadedFilesText: 'Gallwch uwchlwytho uchafswm o 20 ffeil.',
  beforeUploadingHeading: "Cyn i chi uwchlwytho eich ffeiliau'",
  uploadButton: 'Uwchlwytho ffeil',
  noFiles: 'Nid oes ffeiliau wedi cael eu huwchlwytho',
  remove: 'Dileu',
  errors: {
    title: 'Mae yna broblem',
    miam_domesticAbuseEvidenceDocs: {
      maxDocumentsReached: 'Gallwch uwchlwytho uchafswm o 20 ffeil.',
      wrongFileExtension: "Dim ond ffeiliau JPG, BMP, PNG, TIF, PDF, DOC neu DOCX sy'n cael eu caniatáu.",
      filenameTooLong: 'Rhaid i enwau ffeiliau fod yn 250 nod neu lai.',
      fileTooLarge: 'Rhaid i ffeiliau fod yn llai na 20MB.',
      uploadError: 'Ni ellir uwchlwytho’r ddogfen.',
      deleteError: "Ni ellir dileu'r ddogfen.",
      noFile: 'Uwchlwytho ffeil',
    },
  },
  uploadFileText1:
    "Wrth enwi eich ffeiliau, rhaid i chi gynnwys pa barti mae'r ddogfen yn ymwneud â nhw, y math o ddogfen, er enghraifft, datganiad tyst, a'r dyddiad cyflwyno.",
  uploadFileText2: "Er enghraifft, 'Datganiad Tyst -Enw'r Parti 16.01.25'",
  uploadFileText3:
    "Mae hyn yn bwysig i sicrhau eich bod chi a'r llys yn gallu olrhain y dogfennau yn eich achos. Os na fyddwch yn defnyddio'r fformat hwn, efallai y bydd yn rhaid i'r llys newid enwau'r ffeiliau.",
  uploadFileText4: 'Uwchlwytho ffeiliau o gyfrifiadur',
  uploadFileText5:
    "I uwchlwytho ffeiliau lluosog, dewiswch yr un cyntaf, yna daliwch y botwm 'Ctrl' (neu allwedd 'Command' ar gyfer cyfrifiaduron Apple) a dewiswch y ffeiliau eraill.",
  filesAddedHeading: "Ffeiliau wedi'u hychwanegu",
  chooseFile: 'Dewis ffeiliau',
  dropFile: 'Llusgo a gollwng ffeiliau yma neu cliciwch i ddewis ffeiliau',
  uploadFileTitle: 'Uwchlwytho ffeiliau',
};

/* eslint-disable @typescript-eslint/ban-types */
describe('C100-rebuild > MIAM >  domestic-abuse > upload-evidence', () => {
  const commonContent = { language: 'en', userCase: { applyingWith: 'alone' } } as unknown as CommonContent;
  // eslint-disable-next-line jest/expect-expect
  test('should return correct english content', () => {
    languageAssertions('en', en, () => generateContent({ ...commonContent, language: 'en' }));
  });

  // eslint-disable-next-line jest/expect-expect
  test('should return correct welsh content', () => {
    languageAssertions('cy', cy, () => generateContent({ ...commonContent, language: 'cy' }));
  });

  test('should contain Continue button', () => {
    const generatedContent = generateContent(commonContent);
    const form = generatedContent.form as FormContent | undefined;
    expect(
      (form?.onlyContinue?.text as LanguageLookup)(generatePageContent({ language: 'en' }) as Record<string, never>)
    ).toBe('Continue');
  });
  test('should contain SaveAndComeLater button', () => {
    const generatedContent = generateContent(commonContent);
    const form = generatedContent.form as FormContent | undefined;
    expect(
      (form?.saveAndComeLater?.text as LanguageLookup)(generatePageContent({ language: 'en' }) as Record<string, never>)
    ).toBe('Save and come back later');
  });

  test('should get correct uploaded files', () => {
    expect(
      generateContent({
        language: 'en',
        additionalData: {
          req: {
            session: {
              userCase: {
                miam_domesticAbuseEvidenceDocs: [
                  {
                    document_url: 'test/1234',
                    document_binary_url: 'binary/test/1234',
                    document_filename: 'test_document',
                    document_hash: '1234',
                    document_creation_date: '1/1/2024',
                  },
                ],
              },
            },
          },
        },
      } as unknown as CommonContent).fileUploadConfig
    ).toStrictEqual({
      errorMessage: null,
      hintText:
        "When naming your files you must include which party the document relates to, the type of document, for example 'witness statement', and the date of submission.",
      labelText: 'Upload your documents',
      noFilesText: 'No files uploaded',
      removeFileText: 'Remove',
      uploadButtonText: 'Upload file',
    });
    expect(
      generateContent({
        language: 'en',
        additionalData: {
          req: {
            session: {
              userCase: {
                miam_domesticAbuseEvidenceDocs: [
                  {
                    document_url: 'test/1234',
                    document_binary_url: 'binary/test/1234',
                    document_filename: 'test_document',
                    document_hash: '1234',
                    document_creation_date: '1/1/2024',
                  },
                ],
              },
            },
          },
        },
      } as unknown as CommonContent).uploadedFiles
    ).toStrictEqual([
      {
        document_binary_url: 'binary/test/1234',
        document_creation_date: '1/1/2024',
        document_filename: 'test_document',
        document_hash: '1234',
        document_url: 'test/1234',
        id: '1234',
      },
    ]);
  });

  test('should get correct error messages', () => {
    expect(
      generateContent({
        language: 'en',
        additionalData: {
          req: {
            session: {
              errors: [{ errorType: 'fileTooLarge', propertyName: 'miam_domesticAbuseEvidenceDocs' }],
            },
          },
        },
      } as unknown as CommonContent).fileUploadConfig
    ).toStrictEqual({
      errorMessage: 'Files must be under 20MB.',
      hintText:
        "When naming your files you must include which party the document relates to, the type of document, for example 'witness statement', and the date of submission.",
      labelText: 'Upload your documents',
      noFilesText: 'No files uploaded',
      removeFileText: 'Remove',
      uploadButtonText: 'Upload file',
    });
    expect(
      generateContent({
        language: 'en',
        additionalData: {
          req: {
            session: {
              errors: [{ errorType: 'fileTooLarge', propertyName: 'miam_domesticAbuseEvidenceDocs' }],
            },
          },
        },
      } as unknown as CommonContent).uploadedFiles
    ).toStrictEqual([]);
  });
});
