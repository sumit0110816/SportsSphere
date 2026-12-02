/**
 * Reusable Cloudinary Upload & Validation Service — Coach Platform (Port 3002)
 * Prepared for training videos and coaching-related images.
 *
 * SECURITY: Never place CLOUDINARY_API_SECRET in frontend code.
 */

export type HighlightMediaType = 'image' | 'video';

export interface CloudinaryUploadOptions {
  folder?: string;
  maxImageSizeMB?: number;
  maxVideoSizeMB?: number;
  maxVideoDurationSec?: number;
  onProgress?: (percent: number) => void;
}

export interface MediaValidationResult {
  valid: boolean;
  mediaType?: HighlightMediaType;
  duration?: number;
  sizeMB?: number;
  error?: string;
}

export interface CloudinaryUploadResult {
  success: boolean;
  secureUrl?: string;
  url?: string;
  thumbnailUrl?: string;
  publicId?: string;
  mediaType?: HighlightMediaType;
  duration?: number;
  bytes?: number;
  format?: string;
  error?: string;
}

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png']);
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);
const ALLOWED_VIDEO_EXT = new Set(['mp4', 'webm']);
const activeUploadFingerprints = new Set<string>();

export const getCloudinaryConfig = () => ({
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'ksh8nmnu',
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'sportsync_highlights',
  folder: import.meta.env.VITE_CLOUDINARY_ASSET_FOLDER || 'sportsync/highlights',
  maxImageSizeMB: Number(import.meta.env.VITE_CLOUDINARY_MAX_IMAGE_SIZE_MB) || 10,
  maxVideoSizeMB: Number(import.meta.env.VITE_CLOUDINARY_MAX_VIDEO_SIZE_MB) || 50,
  maxVideoDurationSec: Number(import.meta.env.VITE_CLOUDINARY_MAX_VIDEO_DURATION_SEC) || 30,
});

function getVideoDurationFromFile(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      cleanup();
      resolve(duration);
    };
    video.onerror = () => {
      cleanup();
      reject(new Error('Unable to read video metadata.'));
    };
    video.src = objectUrl;
  });
}

export async function validateMediaFile(
  file: File,
  options?: Pick<CloudinaryUploadOptions, 'maxImageSizeMB' | 'maxVideoSizeMB' | 'maxVideoDurationSec'>
): Promise<MediaValidationResult> {
  if (!file) return { valid: false, error: 'Please select a file.' };
  const cfg = getCloudinaryConfig();
  const maxImageMB = options?.maxImageSizeMB ?? cfg.maxImageSizeMB;
  const maxVideoMB = options?.maxVideoSizeMB ?? cfg.maxVideoSizeMB;
  const maxDurationSec = options?.maxVideoDurationSec ?? cfg.maxVideoDurationSec;

  const ext = file.name.toLowerCase().split('.').pop() || '';
  const mime = file.type.toLowerCase();
  const isImage = ALLOWED_IMAGE_MIME.has(mime) || ALLOWED_IMAGE_EXT.has(ext);
  const isVideo = ALLOWED_VIDEO_MIME.has(mime) || ALLOWED_VIDEO_EXT.has(ext);

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error: 'Unsupported format. Allowed images: JPG, JPEG, PNG. Allowed videos: MP4, WEBM.',
    };
  }

  const sizeMB = file.size / (1024 * 1024);
  if (isImage) {
    if (sizeMB > maxImageMB) {
      return { valid: false, mediaType: 'image', sizeMB, error: `Image exceeds ${maxImageMB} MB limit.` };
    }
    return { valid: true, mediaType: 'image', sizeMB, duration: 0 };
  }

  if (sizeMB > maxVideoMB) {
    return { valid: false, mediaType: 'video', sizeMB, error: `Video exceeds ${maxVideoMB} MB limit.` };
  }

  try {
    const duration = await getVideoDurationFromFile(file);
    if (duration <= 0 || duration > maxDurationSec) {
      return {
        valid: false,
        mediaType: 'video',
        sizeMB,
        duration,
        error: `Video duration must be between 1s and ${maxDurationSec}s (detected ${duration.toFixed(1)}s).`,
      };
    }
    return { valid: true, mediaType: 'video', sizeMB, duration: Math.round(duration * 10) / 10 };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : 'Invalid video metadata.' };
  }
}

export async function uploadMediaToCloudinary(
  file: File,
  options: CloudinaryUploadOptions = {}
): Promise<CloudinaryUploadResult> {
  const cfg = getCloudinaryConfig();
  const folder = options.folder || cfg.folder;
  const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;

  if (activeUploadFingerprints.has(fingerprint)) {
    return { success: false, error: 'Upload already in progress for this file.' };
  }

  const validation = await validateMediaFile(file, options);
  if (!validation.valid || !validation.mediaType) {
    return { success: false, error: validation.error };
  }

  const mediaType = validation.mediaType;
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${mediaType}/upload`;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', cfg.uploadPreset);
  formData.append('folder', folder);

  activeUploadFingerprints.add(fingerprint);

  try {
    return await new Promise<CloudinaryUploadResult>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint);

      if (options.onProgress && xhr.upload) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            options.onProgress?.(Math.round((event.loaded / event.total) * 100));
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const res = JSON.parse(xhr.responseText);
            const secureUrl = res.secure_url as string;
            resolve({
              success: true,
              secureUrl,
              url: secureUrl,
              thumbnailUrl: mediaType === 'video' ? secureUrl.replace(/\.[^/.]+$/, '.jpg') : secureUrl,
              publicId: res.public_id,
              mediaType,
              duration: Number(res.duration ?? validation.duration ?? 0),
              bytes: res.bytes,
              format: res.format,
            });
          } catch {
            resolve({ success: false, error: 'Failed to parse Cloudinary response.' });
          }
        } else {
          try {
            const errRes = JSON.parse(xhr.responseText);
            resolve({ success: false, error: errRes.error?.message || `HTTP ${xhr.status}` });
          } catch {
            resolve({ success: false, error: `Upload failed with HTTP ${xhr.status}` });
          }
        }
      };

      xhr.onerror = () => resolve({ success: false, error: 'Network error during Cloudinary upload.' });
      xhr.send(formData);
    });
  } finally {
    activeUploadFingerprints.delete(fingerprint);
  }
}

export async function uploadVideoToCloudinary(
  file: File,
  onProgress?: (percent: number) => void
): Promise<CloudinaryUploadResult> {
  return uploadMediaToCloudinary(file, { onProgress });
}
