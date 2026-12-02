import React, { useState, useEffect, useRef } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase/config';
import {
  validateMediaFile,
  uploadMediaToCloudinary,
  fetchSignedUploadParams,
  getCloudinarySettings,
  type HighlightMediaType,
} from '../services/cloudinaryService';
import { publishHighlight } from '../services/highlightsService';
import { getLoggedInStudent } from '../utils/userSession';

interface PostHighlightModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast: (msg: string) => void;
  onPublished?: () => void;
}

const SPORTS_OPTIONS = [
  'Athletics',
  'Football',
  'Badminton',
  'Basketball',
  'Swimming',
  'Volleyball',
  'Cricket',
];

export const PostHighlightModal: React.FC<PostHighlightModalProps> = ({
  isOpen,
  onClose,
  showToast,
  onPublished,
}) => {
  const student = getLoggedInStudent();
  const settings = getCloudinarySettings();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(auth?.currentUser ?? null);
  const [loginEmail, setLoginEmail] = useState(student.email || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mediaType, setMediaType] = useState<HighlightMediaType | null>(null);
  const [detectedDuration, setDetectedDuration] = useState<number>(0);

  const [sport, setSport] = useState<string>(student.sport || 'Athletics');
  const [caption, setCaption] = useState<string>('');

  const [validationError, setValidationError] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>('');

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setMediaType(null);
    setDetectedDuration(0);
    setCaption('');
    setValidationError('');
    setIsUploading(false);
    setUploadProgress(0);
    setUploadStage('');
  };

  const handleClose = () => {
    if (isUploading) return;
    resetForm();
    onClose();
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setValidationError('');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setMediaType(null);
    setDetectedDuration(0);

    const check = await validateMediaFile(file);
    if (!check.valid || !check.mediaType) {
      setValidationError(check.error || 'Invalid file selected.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setMediaType(check.mediaType);
    setDetectedDuration(check.duration || 0);
  };

  const handleInlineFirebaseSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
      showToast('Signed in with Firebase Authentication!');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Firebase login failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google!');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;

    if (!isFirebaseConfigured() || !auth) {
      setValidationError('Firebase is not configured. Add your VITE_FIREBASE_* keys to miniproject-student-dashboard/.env first.');
      return;
    }

    if (!firebaseUser) {
      setValidationError('Please sign in with Firebase Authentication above before posting a highlight.');
      return;
    }

    if (!selectedFile || !mediaType) {
      setValidationError('Please select a valid JPG/PNG image or MP4/WEBM video (max 30s).');
      return;
    }

    if (!caption.trim()) {
      setValidationError('Please add a short caption describing your highlight.');
      return;
    }

    setValidationError('');
    setIsUploading(true);
    setUploadProgress(0);
    setUploadStage('Validating and uploading media to Cloudinary...');

    try {
      // Optional production signed upload parameters
      const functionsBaseUrl = import.meta.env.VITE_CLOUD_FUNCTIONS_BASE_URL;
      let signedParams: { signature: string; timestamp: number; apiKey: string } | undefined;
      if (functionsBaseUrl) {
        const token = await firebaseUser.getIdToken();
        const sig = await fetchSignedUploadParams(functionsBaseUrl, token, settings.assetFolder);
        if (sig) signedParams = sig;
      }

      const uploadRes = await uploadMediaToCloudinary(selectedFile, {
        folder: settings.assetFolder,
        signedParams,
        onProgress: (pct) => setUploadProgress(pct),
      });

      if (!uploadRes.success || !uploadRes.secureUrl || !uploadRes.publicId) {
        setValidationError(uploadRes.error || 'Cloudinary upload failed.');
        setIsUploading(false);
        return;
      }

      setUploadStage('Verifying and saving highlight to Firestore...');

      const profileName = student.name?.trim();
      const athleteName =
        (profileName && profileName !== 'Student Athlete' ? profileName : '') ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'SportSync Athlete';

      const publishRes = await publishHighlight({
        athleteName,
        sport,
        caption: caption.trim(),
        mediaUrl: uploadRes.secureUrl,
        publicId: uploadRes.publicId,
        mediaType: uploadRes.mediaType || mediaType,
        duration: uploadRes.duration ?? detectedDuration ?? 0,
      });

      if (!publishRes.success) {
        setValidationError(publishRes.error || 'Failed to publish highlight to Firestore.');
        setIsUploading(false);
        return;
      }

      showToast('Highlight uploaded to Cloudinary and published in real time!');
      resetForm();
      onPublished?.();
      onClose();
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Unexpected error posting highlight.');
      setIsUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">video_library</span>
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900">Post Athletic Highlight</h3>
              <p className="text-[11px] text-slate-500">
                JPG, PNG (max {settings.maxImageSizeMB}MB) • MP4, WEBM (max {settings.maxVideoSizeMB}MB, {settings.maxVideoDurationSec}s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Firebase Auth Check */}
        {!isFirebaseConfigured() ? (
          <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <p className="font-bold">Firebase Configuration Required</p>
            <p className="mt-1 text-[11px]">
              Set <code className="font-mono bg-amber-100 px-1 rounded">VITE_FIREBASE_*</code> variables in{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">miniproject-student-dashboard/.env</code> to enable Firebase Auth &amp; Firestore publishing.
            </p>
          </div>
        ) : !firebaseUser ? (
          <form onSubmit={handleInlineFirebaseSignIn} className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Sign in with Firebase Auth to Post</span>
              <a
                href="http://localhost:3004"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-semibold text-blue-600 hover:underline"
              >
                Auth Gateway :3004
              </a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="email"
                required
                placeholder="Email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              />
              <input
                type="password"
                required
                placeholder="Password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              />
            </div>
            {authError && <p className="text-[11px] text-rose-600 font-semibold">{authError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={authLoading}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {authLoading ? 'Signing in...' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authLoading}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Google Sign-In
              </button>
            </div>
          </form>
        ) : (
          <div className="mb-4 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs text-emerald-900">
            <span className="font-semibold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-emerald-600">verified_user</span>
              Authenticated: {firebaseUser.displayName || firebaseUser.email}
            </span>
            <span className="font-mono text-[10px] text-emerald-700">UID: {firebaseUser.uid.slice(0, 8)}...</span>
          </div>
        )}

        {/* Highlight Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* File Picker & Preview */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.mp4,.webm,image/jpeg,image/png,video/mp4,video/webm"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              disabled={isUploading}
            />

            {!previewUrl ? (
              <div
                onClick={() => !isUploading && fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!isUploading) handleFileChange(e.dataTransfer.files?.[0]);
                }}
                className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 text-center bg-slate-50 hover:bg-blue-50/40 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-2.5">
                  <span className="material-symbols-outlined text-[24px]">cloud_upload</span>
                </div>
                <p className="text-sm font-bold text-slate-900">Select or drag &amp; drop highlight media</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Videos: MP4 / WEBM up to 30s • Images: JPG / JPEG / PNG
                </p>
              </div>
            ) : (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-950">
                {mediaType === 'video' ? (
                  <video
                    src={previewUrl}
                    controls
                    className="w-full max-h-64 object-contain mx-auto"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Highlight Preview"
                    className="w-full max-h-64 object-contain mx-auto"
                  />
                )}
                <div className="bg-slate-900/90 text-white px-3 py-2 flex items-center justify-between text-[11px]">
                  <span className="truncate font-medium">
                    {selectedFile?.name} ({((selectedFile?.size || 0) / (1024 * 1024)).toFixed(2)} MB
                    {mediaType === 'video' ? ` • ${detectedDuration}s` : ''})
                  </span>
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-sky-300 hover:text-white font-semibold ml-2 shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sport & Caption */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Sport *</label>
              <select
                value={sport}
                onChange={(e) => setSport(e.target.value)}
                disabled={isUploading}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SPORTS_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Highlight Caption *</label>
              <input
                type="text"
                required
                disabled={isUploading}
                placeholder="e.g. 400m State Final kick — 46.82s PB"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Validation / Upload Error */}
          {validationError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
              <span>{validationError}</span>
            </div>
          )}

          {/* Upload Progress */}
          {isUploading && (
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-blue-900">
                <span>{uploadStage}</span>
                <span className="font-mono">{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-200 rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              disabled={isUploading}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading || !selectedFile || !firebaseUser}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">publish</span>
              <span>{isUploading ? `Uploading (${uploadProgress}%)...` : 'Upload & Publish Highlight'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
