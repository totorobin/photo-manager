export interface Album {
  id: string;
  title: string;
  info: string;
  thumbnail: string | null;
  thumbnailThumb: string | null;
  images: string[];
  imageNames: string[];
  imageSizes: number[];
  thumbs: (string | null)[];
  hasThumbs: boolean;
  date: string | null;
  author: string | null;
  lieu: string | null;
}

export interface InfoMd {
  title: string;
  date: string;
  author: string;
  lieu: string;
  thumbnail: string;
  raw: string;
}

export interface FtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  root: string;
}

export interface SavedServer {
  id: string;
  /** Optional display name; falls back to user@host. */
  name: string;
  config: FtpConfig;
  lastUsed?: number;
}

/** webp / jpeg: converted at the chosen size; none: uploaded as it is. */
export type ImageFormat = 'webp' | 'jpeg' | 'none';

export interface ResizeOptions {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  format: ImageFormat;
}

export type UploadStatus = 'pending' | 'resizing' | 'uploading' | 'done' | 'error';

export interface UploadTask {
  id: string;
  albumId: string;
  file: File;
  filename: string;
  status: UploadStatus;
  progress: number;
  resizeOptions: ResizeOptions;
  resizedSize?: number;
  error?: string;
}
