import type { AxiosResponse } from 'axios';
import type { Response } from 'express';

export const transformFileName = (fileName: string): string => {
  return fileName.replace(/\s+/g, '_--_');
};

export const encodeFileName = (fileName: string): string => encodeURIComponent(transformFileName(fileName));

export const deTransformFileName = (fileName: string): string => {
  return fileName.replace(/_--_+/g, ' ');
};
export const enum DOCUMENT_LANGUAGE {
  ENGLISH = 'en',
  WELSH = 'cy',
}

export const sendDocument = (
  res: Response,
  document: AxiosResponse,
  fileName: string,
  forceDownload: boolean
): void => {
  const contentType = document.headers?.['content-type'];
  const mimeType = Array.isArray(contentType) ? contentType[0] : contentType;
  if (typeof mimeType === 'string') {
    res.setHeader('Content-Type', mimeType);
  }
  res.setHeader('Content-Disposition', `${forceDownload ? 'attachment' : 'inline'}; filename=${fileName};`);
  res.end(document.data);
};
