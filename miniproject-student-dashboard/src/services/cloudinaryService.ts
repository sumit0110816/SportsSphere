/**
 * Reusable Cloudinary Upload & Media Validation Service for SportSync
 *
 * Supports:
 * - Images: JPG, JPEG, PNG
 * - Videos: MP4, WEBM (max 30s)
 * - Configurable size limits (default: 10 MB image, 50 MB video; Cloudinary Free plan max: 10 MB / 100 MB)
 * - Client-side metadata duration validation prior to upload
 * - Duplicate concurrent upload prevention
 * - XHR upload progress tracking
 * - Unsigned dev uploads & trusted signed uploads (via backend signature endpoint)
 *
 * SECURITY: Never place CLOUDINARY_API_SECRET in frontend code or VITE_* env vars.
 */

export type HighlightMediaType = 'image' | 'video';

export interface CloudinaryUploadOptions {
  folder?: string;
  maxImageSizeMB?: number;
  maxVideoSizeMB?: number;
  maxVideoDurationSec?: number;
  /** Optional signed upload parameters obtained from a trusted backend */
  signedParams?: {
    signature: string;
    timestamp: number;
    apiKey: string;
  };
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
  publicId?: string;
  mediaType?: HighlightMediaType;
  duration?: number;
  bytes?: number;
  format?: string;
  error?: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png']);

const ALLOWED_VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/webm']);
const ALLOWED_VIDEO_EXTENSIONS = new Set(['mp4', 'webm']);

// Track active in-flight uploads by file fingerprint to prevent duplicate concurrent requests
const activeUploadFingerprints = new Set<string>();

export const getCloudinarySettings = () => {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'ksh8nmnu';
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'sportsync_highlights';
  const assetFolder = import.meta.env.VITE_CLOUDINARY_ASSET_FOLDER || 'sportsync/highlights';

  const maxImageSizeMB = Number(import.meta.env.VITE_CLOUDINARY_MAX_IMAGE_SIZE_MB) || 10;
  const maxVideoSizeMB = Number(import.meta.env.VITE_CLOUDINARY_MAX_VIDEO_SIZE_MB) || 50;
  const maxVideoDurationSec = Number(import.meta.env.VITE_CLOUDINARY_MAX_VIDEO_DURATION_SEC) || 30;

  return {
    cloudName,
    uploadPreset,
    assetFolder,
    maxImageSizeMB,
    maxVideoSizeMB,
    maxVideoDurationSec,
  };
};

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function getFileFingerprint(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

/**
 * Inspect video duration in browser using HTML5 video metadata
 */
export function getVideoDurationFromFile(file: File): Promise<number> {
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
      reject(new Error('Unable to read video metadata. Please ensure the file is a valid MP4 or WEBM video.'));
    };

    video.src = objectUrl;
  });
}

/**
 * Validate media format, size, and video duration (<= 30s) before uploading
 */
export async function validateMediaFile(
  file: File,
  options?: Pick<CloudinaryUploadOptions, 'maxImageSizeMB' | 'maxVideoSizeMB' | 'maxVideoDurationSec'>
): Promise<MediaValidationResult> {
  if (!file) {
    return { valid: false, error: 'Please select an image or video file.' };
  }

  const settings = getCloudinarySettings();
  const maxImageSizeMB = options?.maxImageSizeMB ?? settings.maxImageSizeMB;
  const maxVideoSizeMB = options?.maxVideoSizeMB ?? settings.maxVideoSizeMB;
  const maxVideoDurationSec = options?.maxVideoDurationSec ?? settings.maxVideoDurationSec;

  const ext = getFileExtension(file.name);
  const mime = file.type.toLowerCase();

  const isImage = ALLOWED_IMAGE_MIME_TYPES.has(mime) || ALLOWED_IMAGE_EXTENSIONS.has(ext);
  const isVideo = ALLOWED_VIDEO_MIME_TYPES.has(mime) || ALLOWED_VIDEO_EXTENSIONS.has(ext);

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error: 'Unsupported file format. Allowed images: JPG, JPEG, PNG. Allowed videos: MP4, WEBM.',
    };
  }

  const sizeMB = file.size / (1024 * 1024);

  if (isImage) {
    if (sizeMB > maxImageSizeMB) {
      return {
        valid: false,
        mediaType: 'image',
        sizeMB,
        error: `Image size (${sizeMB.toFixed(1)} MB) exceeds the ${maxImageSizeMB} MB limit.`,
      };
    }
    return { valid: true, mediaType: 'image', sizeMB, duration: 0 };
  }

  // Video validation
  if (sizeMB > maxVideoSizeMB) {
    return {
      valid: false,
      mediaType: 'video',
      sizeMB,
      error: `Video size (${sizeMB.toFixed(1)} MB) exceeds the ${maxVideoSizeMB} MB limit.`,
    };
  }

  try {
    const duration = await getVideoDurationFromFile(file);
    if (duration <= 0) {
      return {
        valid: false,
        mediaType: 'video',
        sizeMB,
        error: 'Could not determine video duration. Please try another MP4 or WEBM file.',
      };
    }
    if (duration > maxVideoDurationSec) {
      return {
        valid: false,
        mediaType: 'video',
        sizeMB,
        duration,
        error: `Video duration is ${duration.toFixed(1)}s. Maximum allowed duration is ${maxVideoDurationSec} seconds.`,
      };
    }
    return {
      valid: true,
      mediaType: 'video',
      sizeMB,
      duration: Math.round(duration * 10) / 10,
    };
  } catch (err) {
    return {
      valid: false,
      mediaType: 'video',
      sizeMB,
      error: err instanceof Error ? err.message : 'Failed to validate video duration.',
    };
  }
}

/**
 * Fetch signed upload parameters from trusted backend if configured
 */
export async function fetchSignedUploadParams(
  functionsBaseUrl: string,
  idToken: string,
  folder: string
): Promise<{ signature: string; timestamp: number; apiKey: string } | null> {
  try {
    const res = await fetch(`${functionsBaseUrl.replace(/\/$/, '')}/getCloudinaryUploadSignature`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ folder }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.signature && data.timestamp && data.apiKey) {
      return {
        signature: data.signature,
        timestamp: data.timestamp,
        apiKey: data.apiKey,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Upload an image or video directly to Cloudinary with validation, progress, and duplicate protection
 */
export async function uploadMediaToCloudinary(
  file: File,
  options: CloudinaryUploadOptions = {}
): Promise<CloudinaryUploadResult> {
  const settings = getCloudinarySettings();
  const folder = options.folder || settings.assetFolder;
  const fingerprint = getFileFingerprint(file);

  if (activeUploadFingerprints.has(fingerprint)) {
    return {
      success: false,
      error: 'This file is already being uploaded. Please wait for the current upload to complete.',
    };
  }

  const validation = await validateMediaFile(file, options);
  if (!validation.valid || !validation.mediaType) {
    return {
      success: false,
      error: validation.error || 'Invalid media file.',
    };
  }

  if (!settings.cloudName || !settings.uploadPreset) {
    return {
      success: false,
      error: 'Cloudinary configuration is missing. Check VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.',
    };
  }

  const mediaType = validation.mediaType;
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(settings.cloudName)}/${mediaType}/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  if (options.signedParams) {
    formData.append('api_key', options.signedParams.apiKey);
    formData.append('timestamp', String(options.signedParams.timestamp));
    formData.append('signature', options.signedParams.signature);
  } else {
    formData.append('upload_preset', settings.uploadPreset);
  }

  activeUploadFingerprints.add(fingerprint);

  try {
    return await new Promise<CloudinaryUploadResult>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint);

      if (options.onProgress && xhr.upload) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            options.onProgress?.(percent);
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const res = JSON.parse(xhr.responseText);
            const actualDuration =
              mediaType === 'video'
                ? Number(res.duration ?? validation.duration ?? 0)
                : 0;

            if (mediaType === 'video' && actualDuration > (options.maxVideoDurationSec ?? settings.maxVideoDurationSec)) {
              resolve({
                success: false,
                error: `Uploaded video duration (${actualDuration.toFixed(1)}s) exceeds the 30-second limit and cannot be published.`,
              });
              return;
            }

            resolve({
              success: true,
              secureUrl: res.secure_url,
              publicId: res.public_id,
              mediaType,
              duration: Math.round(actualDuration * 10) / 10,
              bytes: res.bytes,
              format: res.format,
            });
          } catch {
            resolve({
              success: false,
              error: 'Received an unexpected response from Cloudinary.',
            });
          }
        } else {
          try {
            const errBody = JSON.parse(xhr.responseText);
            resolve({
              success: false,
              error: errBody.error?.message || `Cloudinary upload failed (HTTP ${xhr.status}).`,
            });
          } catch {
            resolve({
              success: false,
              error: `Cloudinary upload failed (HTTP ${xhr.status}).`,
            });
          }
        }
      };

      xhr.onerror = () => {
        resolve({
          success: false,
          error: 'Network error while uploading to Cloudinary. Please check your internet connection.',
        });
      };

      xhr.send(formData);
    });
  } finally {
    activeUploadFingerprints.delete(fingerprint);
  }
}
