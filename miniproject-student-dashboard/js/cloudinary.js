/**
 * SportSync Reusable Cloudinary Service (HTML5 + XHR)
 * Supports both Images (JPG, JPEG, PNG) and Videos (MP4, WEBM, max 30s).
 * Uses VITE_CLOUDINARY_* environment variables and never exposes API secrets.
 */

const STORAGE_KEY = 'sportsphere_cloudinary_config';

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png']);
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);
const ALLOWED_VIDEO_EXT = new Set(['mp4', 'webm']);
const activeUploadFingerprints = new Set();

const DEFAULT_CONFIG = {
  cloudName: import.meta.env?.VITE_CLOUDINARY_CLOUD_NAME || 'ksh8nmnu',
  uploadPreset: import.meta.env?.VITE_CLOUDINARY_UPLOAD_PRESET || 'sportsync_highlights',
  folder: import.meta.env?.VITE_CLOUDINARY_ASSET_FOLDER || 'sportsync/highlights',
  maxImageSizeMB: Number(import.meta.env?.VITE_CLOUDINARY_MAX_IMAGE_SIZE_MB) || 10,
  maxVideoSizeMB: Number(import.meta.env?.VITE_CLOUDINARY_MAX_VIDEO_SIZE_MB) || 50,
  maxVideoDurationSec: Number(import.meta.env?.VITE_CLOUDINARY_MAX_VIDEO_DURATION_SEC) || 30,
};

export function getCloudinaryConfig() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Migrate away from legacy demo config if present
      if (parsed.cloudName === 'sportsphere-demo') {
        localStorage.removeItem(STORAGE_KEY);
        return { ...DEFAULT_CONFIG };
      }
      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch (e) {
    console.warn('Error reading Cloudinary config:', e);
  }
  return { ...DEFAULT_CONFIG };
}

export function saveCloudinaryConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_CONFIG, ...config }));
    return true;
  } catch (e) {
    console.error('Error saving Cloudinary config:', e);
    return false;
  }
}

export function getVideoDurationFromFile(file) {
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
      reject(new Error('Unable to read video metadata. Please select a valid MP4 or WEBM file.'));
    };
    video.src = objectUrl;
  });
}

export async function validateMediaFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select an image or video file.' };
  }

  const config = getCloudinaryConfig();
  const ext = (file.name.toLowerCase().split('.').pop() || '').trim();
  const mime = (file.type || '').toLowerCase();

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
    if (sizeMB > config.maxImageSizeMB) {
      return {
        valid: false,
        mediaType: 'image',
        error: `Image size (${sizeMB.toFixed(1)} MB) exceeds the ${config.maxImageSizeMB} MB limit.`,
      };
    }
    return { valid: true, mediaType: 'image', duration: 0, sizeMB };
  }

  if (sizeMB > config.maxVideoSizeMB) {
    return {
      valid: false,
      mediaType: 'video',
      error: `Video size (${sizeMB.toFixed(1)} MB) exceeds the ${config.maxVideoSizeMB} MB limit.`,
    };
  }

  try {
    const duration = await getVideoDurationFromFile(file);
    if (duration <= 0) {
      return { valid: false, mediaType: 'video', error: 'Could not read video duration.' };
    }
    if (duration > config.maxVideoDurationSec) {
      return {
        valid: false,
        mediaType: 'video',
        duration,
        error: `Video is ${duration.toFixed(1)}s long. Maximum allowed duration is ${config.maxVideoDurationSec} seconds.`,
      };
    }
    return { valid: true, mediaType: 'video', duration: Math.round(duration * 10) / 10, sizeMB };
  } catch (err) {
    return {
      valid: false,
      mediaType: 'video',
      error: err instanceof Error ? err.message : 'Failed to validate video duration.',
    };
  }
}

/**
 * Uploads an image or video directly to Cloudinary with validation, progress, and duplicate protection.
 */
export async function uploadMediaToCloudinary(file, onProgress) {
  const config = getCloudinaryConfig();
  const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;

  if (activeUploadFingerprints.has(fingerprint)) {
    return { success: false, error: 'Upload already in progress for this file.' };
  }

  const validation = await validateMediaFile(file);
  if (!validation.valid || !validation.mediaType) {
    return { success: false, error: validation.error };
  }

  const mediaType = validation.mediaType;
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${mediaType}/upload`;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', config.uploadPreset || 'sportsync_highlights');
  if (config.folder) {
    formData.append('folder', config.folder);
  }

  activeUploadFingerprints.add(fingerprint);

  try {
    return await new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint);

      if (onProgress && xhr.upload) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const res = JSON.parse(xhr.responseText);
            const secureUrl = res.secure_url;
            const actualDuration =
              mediaType === 'video' ? Number(res.duration ?? validation.duration ?? 0) : 0;

            if (mediaType === 'video' && actualDuration > config.maxVideoDurationSec) {
              resolve({
                success: false,
                error: `Uploaded video duration (${actualDuration.toFixed(1)}s) exceeds ${config.maxVideoDurationSec}s limit.`,
              });
              return;
            }

            resolve({
              success: true,
              url: secureUrl,
              secureUrl,
              thumbnailUrl: mediaType === 'video' ? secureUrl.replace(/\.[^/.]+$/, '.jpg') : secureUrl,
              duration: Math.round(actualDuration * 10) / 10,
              publicId: res.public_id,
              mediaType,
              format: res.format,
              bytes: res.bytes,
            });
          } catch {
            resolve({ success: false, error: 'Failed to parse Cloudinary response.' });
          }
        } else {
          try {
            const errRes = JSON.parse(xhr.responseText);
            resolve({
              success: false,
              error: errRes.error?.message || `Upload failed with status ${xhr.status}`,
            });
          } catch {
            resolve({ success: false, error: `Upload failed with status ${xhr.status}` });
          }
        }
      };

      xhr.onerror = () => {
        resolve({ success: false, error: 'Network connection failed during Cloudinary upload.' });
      };

      xhr.send(formData);
    });
  } finally {
    activeUploadFingerprints.delete(fingerprint);
  }
}

export async function uploadVideoToCloudinary(file, onProgress) {
  return uploadMediaToCloudinary(file, onProgress);
}
