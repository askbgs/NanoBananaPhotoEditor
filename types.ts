
export enum AppStatus {
  Idle = 'idle',
  Processing = 'processing',
  Success = 'success',
  Error = 'error',
}

export interface UploadedFile {
  file: File;
  base64: string;
  mimeType: string;
}

export interface EditResult {
  imageBase64: string | null;
  text: string | null;
}
