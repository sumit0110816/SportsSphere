import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Trophy,
  MapPin,
  Calendar,
  Users,
  Upload,
  Film,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Clock,
  IndianRupee,
  Phone,
  LogIn,
  Navigation,
  QrCode,
  Lock,
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../../firebase/config';
import { uploadMediaToCloudinary, validateMediaFile } from '../../utils/cloudinary';
import { createOrganizerEvent, updateOrganizerEvent } from '../../services/organizerFirestoreService';
import { SportEvent } from '../../types';

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingEvent?: SportEvent | null;
  organizerName?: string;
  organizationId?: string;
  onEventSaved?: (savedEvent: Partial<SportEvent>, isEdit: boolean) => void;
}

const SPORTS_LIST = [
  'Football',
  'Basketball',
  'Cricket',
  'Athletics',
  'Badminton',
  'Volleyball',
  'Tennis',
  'Swimming',
  'Kabaddi',
  'Hockey',
  'Table Tennis',
  'Chess',
];

const TIERS_LIST: SportEvent['circuitTier'][] = [
  'District',
  'State',
  'Inter-University',
  'National',
];

const GENDER_LIST: Array<'Open' | 'Men' | 'Women' | 'Mixed'> = [
  'Open',
  'Men',
  'Women',
  'Mixed',
];

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  isOpen,
  onClose,
  editingEvent = null,
  organizerName = 'Tournament Director',
  organizationId = 'Verified Collegiate Org',
  onEventSaved,
}) => {
  const isEdit = Boolean(editingEvent?.id);

  // Core 21 Event Fields
  const [title, setTitle] = useState('');
  const [sport, setSport] = useState('Football');
  const [description, setDescription] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [posterMediaType, setPosterMediaType] = useState<'image' | 'video'>('image');
  const [posterPublicId, setPosterPublicId] = useState('');

  const [date, setDate] = useState('');
  const [registrationStartDate, setRegistrationStartDate] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');

  const [venue, setVenue] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [latitude, setLatitude] = useState('15.8497');
  const [longitude, setLongitude] = useState('74.4977');
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletMarkerRef = useRef<L.CircleMarker | null>(null);

  const [circuitTier, setCircuitTier] = useState<SportEvent['circuitTier']>('District');
  const [participationType, setParticipationType] = useState<'Individual' | 'Team'>('Team');
  const [totalCapacity, setTotalCapacity] = useState('16');
  const [feeAmount, setFeeAmount] = useState('500');
  const [paymentCollectionMethod, setPaymentCollectionMethod] = useState<'razorpay' | 'upi_qr' | 'both'>('both');
  const [paymentQrUrl, setPaymentQrUrl] = useState('');
  const [paymentQrPublicId, setPaymentQrPublicId] = useState('');
  const [paymentUpiId, setPaymentUpiId] = useState('');
  const [paymentAccountName, setPaymentAccountName] = useState('');
  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [qrError, setQrError] = useState('');

  const [eligibility, setEligibility] = useState('Valid College / Federation ID required');
  const [ageGroup, setAgeGroup] = useState('Under-23 / Open Collegiate');
  const [genderCategory, setGenderCategory] = useState<'Open' | 'Men' | 'Women' | 'Mixed'>('Open');
  const [contactInfo, setContactInfo] = useState('');

  // Media upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [mediaError, setMediaError] = useState('');

  // Form submit & auth state
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [authUser, setAuthUser] = useState(() => auth?.currentUser || null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!auth) return;
    setAuthUser(auth.currentUser);
    const unsub = auth.onAuthStateChanged((u) => setAuthUser(u));
    return () => unsub();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setMediaError('');
    setQrError('');
    setUploadProgress(0);

    if (editingEvent) {
      setTitle(editingEvent.title || '');
      setSport(editingEvent.sport || 'Football');
      setDescription(editingEvent.description || '');
      setPosterUrl(editingEvent.posterUrl || '');
      setPosterMediaType(editingEvent.posterMediaType || 'image');
      setPosterPublicId(editingEvent.posterPublicId || '');
      setDate(editingEvent.date || '');
      setRegistrationStartDate(editingEvent.registrationStartDate || '');
      setRegistrationDeadline(editingEvent.registrationDeadline || '');
      setStartTime(editingEvent.startTime || '09:00');
      setEndTime(editingEvent.endTime || '18:00');
      setVenue(editingEvent.venue || '');
      setCity(editingEvent.city || '');
      setDistrict(editingEvent.district || '');
      setStateName(editingEvent.state || '');
      setLatitude(editingEvent.latitude ? String(editingEvent.latitude) : '15.8497');
      setLongitude(editingEvent.longitude ? String(editingEvent.longitude) : '74.4977');
      setCircuitTier(editingEvent.circuitTier || 'District');
      setParticipationType(editingEvent.participationType || 'Team');
      setTotalCapacity(String(editingEvent.totalCapacity || 16));
      setFeeAmount(String(editingEvent.feeAmount ?? 0));
      setPaymentCollectionMethod(editingEvent.paymentCollectionMethod || 'both');
      setPaymentQrUrl(editingEvent.paymentQrUrl || '');
      setPaymentQrPublicId(editingEvent.paymentQrPublicId || '');
      setPaymentUpiId(editingEvent.paymentUpiId || '');
      setPaymentAccountName(editingEvent.paymentAccountName || '');
      setEligibility(editingEvent.eligibility || 'Valid College / Federation ID required');
      setAgeGroup(editingEvent.ageGroup || 'Open');
      setGenderCategory(editingEvent.genderCategory || 'Open');
      setContactInfo(editingEvent.contactInfo || '');
    } else {
      setTitle('');
      setSport('Football');
      setDescription('');
      setPosterUrl('');
      setPosterMediaType('image');
      setPosterPublicId('');
      setDate('');
      setRegistrationStartDate('');
      setRegistrationDeadline('');
      setStartTime('09:00');
      setEndTime('18:00');
      setVenue('');
      setCity('');
      setDistrict('');
      setStateName('');
      setLatitude('15.8497');
      setLongitude('74.4977');
      setCircuitTier('District');
      setParticipationType('Team');
      setTotalCapacity('16');
      setFeeAmount('500');
      setPaymentCollectionMethod('both');
      setPaymentQrUrl('');
      setPaymentQrPublicId('');
      setPaymentUpiId('');
      setPaymentAccountName('');
      setEligibility('Valid College / Federation ID required');
      setAgeGroup('Under-23 / Open Collegiate');
      setGenderCategory('Open');
      setContactInfo('');
    }
  }, [isOpen, editingEvent]);

  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;
    const latNum = parseFloat(latitude) || 15.8497;
    const lngNum = parseFloat(longitude) || 74.4977;

    if (leafletMapRef.current) {
      leafletMapRef.current.remove();
      leafletMapRef.current = null;
      leafletMarkerRef.current = null;
    }

    const map = L.map(mapContainerRef.current).setView([latNum, lngNum], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.circleMarker([latNum, lngNum], {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 1,
    }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const clickedLat = ev.latlng.lat.toFixed(6);
      const clickedLng = ev.latlng.lng.toFixed(6);
      setLatitude(clickedLat);
      setLongitude(clickedLng);
      marker.setLatLng([ev.latlng.lat, ev.latlng.lng]);
    });

    leafletMapRef.current = map;
    leafletMarkerRef.current = marker;

    const timer = setTimeout(() => map.invalidateSize(), 200);
    return () => {
      clearTimeout(timer);
      map.remove();
      leafletMapRef.current = null;
      leafletMarkerRef.current = null;
    };
  }, [isOpen]);

  useEffect(() => {
    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    if (!Number.isNaN(latNum) && !Number.isNaN(lngNum) && leafletMapRef.current && leafletMarkerRef.current) {
      leafletMarkerRef.current.setLatLng([latNum, lngNum]);
      leafletMapRef.current.panTo([latNum, lngNum]);
    }
  }, [latitude, longitude]);

  const handleDetectOrganizerGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(pos.coords.latitude.toFixed(6));
      setLongitude(pos.coords.longitude.toFixed(6));
    });
  };

  if (!isOpen) return null;

  const handlePosterFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError('');
    setUploadProgress(0);

    const check = await validateMediaFile(file);
    if (!check.valid) {
      setMediaError(check.error || 'Invalid media file.');
      return;
    }

    setUploadingMedia(true);
    const res = await uploadMediaToCloudinary(file, {
      folder: 'sportsync/event_posters',
      onProgress: (pct) => setUploadProgress(pct),
    });
    setUploadingMedia(false);

    if (!res.success || !res.secureUrl) {
      setMediaError(res.error || 'Cloudinary upload failed.');
      return;
    }

    setPosterUrl(res.secureUrl);
    setPosterMediaType(res.mediaType || 'image');
    setPosterPublicId(res.publicId || '');
  };

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrError('');

    if (!file.type.startsWith('image/')) {
      setQrError('Please upload a valid QR scanner image (PNG, JPG, WEBP).');
      return;
    }

    setUploadingQr(true);
    const res = await uploadMediaToCloudinary(file, {
      folder: 'sportsync/payment_scanners',
    });
    setUploadingQr(false);

    if (!res.success || !res.secureUrl) {
      setQrError(res.error || 'QR Scanner upload failed. Please try again.');
      return;
    }

    setPaymentQrUrl(res.secureUrl);
    setPaymentQrPublicId(res.publicId || '');
  };

  const handleInlineAuth = async (mode: 'signin' | 'signup' | 'google') => {
    if (!auth) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      if (mode === 'google' && googleProvider) {
        await signInWithPopup(auth, googleProvider);
      } else if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
      } else {
        await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!isFirebaseConfigured() || !auth) {
      setFormError('Firebase is not configured. Check organizer2/.env.');
      return;
    }
    if (!auth.currentUser) {
      setFormError('Please sign in with Firebase Auth above before saving.');
      return;
    }

    // Required fields validation
    if (!title.trim() || !description.trim() || !date || !venue.trim() || !city.trim() || !district.trim() || !stateName.trim() || !contactInfo.trim()) {
      setFormError('Please fill in all required event, schedule, location, and contact fields.');
      return;
    }

    const parsedCap = parseInt(totalCapacity, 10);
    const parsedFee = Number(feeAmount);
    if (Number.isNaN(parsedCap) || parsedCap <= 0) {
      setFormError('Maximum participants/teams must be greater than 0.');
      return;
    }
    if (Number.isNaN(parsedFee) || parsedFee < 0) {
      setFormError('Registration fee must be 0 or greater.');
      return;
    }
    if (parsedFee > 0 && (paymentCollectionMethod === 'upi_qr' || paymentCollectionMethod === 'both') && !paymentQrUrl) {
      setFormError('Please upload a Payment QR Scanner, or switch Payment Method to Razorpay Gateway (no QR needed).');
      return;
    }
    if (registrationStartDate && registrationDeadline && registrationStartDate > registrationDeadline) {
      setFormError('Registration Start Date cannot be after Registration Deadline.');
      return;
    }
    if (registrationDeadline && date && registrationDeadline > date) {
      setFormError('Registration Deadline cannot be after the Event Date.');
      return;
    }

    const daysDiff = Math.max(
      0,
      Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    );

    const payload: Omit<SportEvent, 'id' | 'registeredCount' | 'status' | 'approvalStatus' | 'publicationStatus'> = {
      organizerId: auth.currentUser.uid,
      organizationId,
      organizerName: auth.currentUser.displayName || organizerName,
      title: title.trim(),
      subtitle: `${participationType} • ${circuitTier || 'District'} Level • ${genderCategory}`,
      sport,
      description: description.trim(),
      posterUrl,
      posterMediaType,
      posterPublicId,
      date,
      registrationStartDate: registrationStartDate || date,
      registrationDeadline: registrationDeadline || date,
      startTime,
      endTime,
      daysLeft: daysDiff,
      daysLeftColor: daysDiff <= 7 ? 'red' : 'blue',
      venue: venue.trim(),
      city: city.trim(),
      district: district.trim(),
      state: stateName.trim(),
      latitude: parseFloat(latitude) || 15.8497,
      longitude: parseFloat(longitude) || 74.4977,
      circuitTier,
      participationType,
      totalCapacity: parsedCap,
      fee: parsedFee === 0 ? 'Free' : `₹${parsedFee}`,
      feeAmount: parsedFee,
      paymentCollectionMethod: parsedFee === 0 ? undefined : paymentCollectionMethod,
      paymentQrUrl: parsedFee === 0 || paymentCollectionMethod === 'razorpay' ? '' : paymentQrUrl,
      paymentQrPublicId: parsedFee === 0 || paymentCollectionMethod === 'razorpay' ? '' : paymentQrPublicId,
      paymentUpiId: parsedFee === 0 || paymentCollectionMethod === 'razorpay' ? '' : paymentUpiId.trim(),
      paymentAccountName: parsedFee === 0 ? '' : (paymentAccountName.trim() || auth.currentUser.displayName || organizerName),
      eligibility: eligibility.trim(),
      ageGroup: ageGroup.trim(),
      genderCategory,
      contactInfo: contactInfo.trim(),
    };

    setSubmitting(true);
    try {
      if (isEdit && editingEvent) {
        const res = await updateOrganizerEvent(editingEvent.id, payload, editingEvent.organizerId);
        if (!res.success) {
          setFormError(res.error || 'Failed to update event.');
          return;
        }
        onEventSaved?.({ ...editingEvent, ...payload }, true);
      } else {
        const res = await createOrganizerEvent(
          payload,
          organizationId,
          auth.currentUser.displayName || organizerName
        );
        if (!res.success || !res.id) {
          setFormError(res.error || 'Failed to create event.');
          return;
        }
        onEventSaved?.(
          {
            ...payload,
            id: res.id,
            eventId: res.id,
            registeredCount: 0,
            approvalStatus: 'Pending',
            publicationStatus: 'unpublished',
            status: 'pending',
          },
          false
        );
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden animate-scale-in max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-lg">
                {isEdit ? 'Edit Tournament Event' : 'Create Sanctioned Event'}
              </h2>
              <p className="text-xs text-blue-100">
                {isEdit
                  ? 'Update details for your event while preserving approval rules.'
                  : 'Saved to Firestore as Pending Approval until admin sanction.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Inline Firebase Auth Banner if not signed in */}
          {!authUser && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-amber-800 text-xs font-bold">
                <LogIn className="w-4 h-4 text-amber-600" />
                Firebase Organizer Authentication Required to Save Events
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Organizer email"
                  className="text-xs bg-white border border-amber-200 rounded-lg px-3 py-2 outline-hidden"
                />
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="text-xs bg-white border border-amber-200 rounded-lg px-3 py-2 outline-hidden"
                />
              </div>
              {authError && <p className="text-[11px] text-rose-600 font-semibold">{authError}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => handleInlineAuth('signin')}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => handleInlineAuth('signup')}
                  className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Register Organizer
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => handleInlineAuth('google')}
                  className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            </div>
          )}

          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {formError}
            </div>
          )}

          {/* Section 1: Identity & Poster (Image or Video) */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">
              1. Event Identity & Poster Media
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Event Name *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Inter-Collegiate Football Cup 2026"
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 outline-hidden"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Sport Category *
                </label>
                <select
                  value={sport}
                  onChange={(e) => setSport(e.target.value)}
                  className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
                >
                  {SPORTS_LIST.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Event Level *
                </label>
                <select
                  value={circuitTier || 'District'}
                  onChange={(e) => setCircuitTier(e.target.value as SportEvent['circuitTier'])}
                  className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
                >
                  {TIERS_LIST.map((t) => (
                    <option key={t} value={t}>{t} Level</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Event Description *
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Rules overview, tournament format, prizes, and key athlete instructions..."
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 outline-hidden"
              />
            </div>

            {/* Cloudinary Image or Video Poster Upload */}
            <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    Event Poster / Promo Media (Image or Video)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Upload JPG/PNG poster (max 10MB) or MP4/WEBM promo video (max 50MB, ≤30s) via Cloudinary.
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,video/mp4,video/webm"
                  onChange={handlePosterFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-interactive inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {uploadingMedia ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Uploading {uploadProgress}%
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-3.5 h-3.5" />
                      <Film className="w-3.5 h-3.5" />
                      Choose Image / Video
                    </>
                  )}
                </button>
              </div>

              {uploadingMedia && (
                <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-blue-600 h-1.5 rounded-full transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              {mediaError && (
                <p className="text-xs text-rose-600 font-semibold">{mediaError}</p>
              )}

              {posterUrl && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 max-h-48 flex items-center justify-center">
                  {posterMediaType === 'video' ? (
                    <video src={posterUrl} controls className="max-h-48 w-full object-contain" />
                  ) : (
                    <img src={posterUrl} alt="Event Poster" className="max-h-48 w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPosterUrl('');
                      setPosterPublicId('');
                    }}
                    className="absolute top-2 right-2 bg-slate-900/75 text-white rounded-full p-1 hover:bg-rose-600 cursor-pointer"
                    title="Remove poster"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Dates & Timings */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">
              2. Schedule & Registration Window
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" /> Event Date *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Registration Opens
                </label>
                <input
                  type="date"
                  value={registrationStartDate}
                  onChange={(e) => setRegistrationStartDate(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Registration Deadline
                </label>
                <input
                  type="date"
                  value={registrationDeadline}
                  onChange={(e) => setRegistrationDeadline(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> Event Start Time *
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> Event End Time *
                </label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Location */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">
              3. Venue & Location
            </h3>
            <div>
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" /> Venue Name *
              </label>
              <input
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., Central Turf Stadium, North Campus"
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-hidden"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City *"
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
              />
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="District *"
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
              />
              <input
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State *"
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
              />
            </div>

            {/* Geo-coordinates & Interactive Leaflet Pin Picker */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-700">
                  Pin Event Location on Map (Click map or enter Latitude / Longitude)
                </span>
                <button
                  type="button"
                  onClick={handleDetectOrganizerGPS}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  <Navigation className="w-3 h-3" /> Use My GPS
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Latitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="e.g. 15.8497"
                    className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-hidden font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Longitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="e.g. 74.4977"
                    className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-hidden font-mono"
                  />
                </div>
              </div>
              <div
                ref={mapContainerRef}
                className="w-full h-44 rounded-xl overflow-hidden border border-slate-200 z-0"
              />
            </div>
          </div>

          {/* Section 4: Participation, Capacity, Fee, Eligibility */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">
              4. Participation, Fee & Eligibility
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Participation Type *
                </label>
                <select
                  value={participationType}
                  onChange={(e) => setParticipationType(e.target.value as 'Individual' | 'Team')}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                >
                  <option value="Team">Team Participation</option>
                  <option value="Individual">Individual Participation</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" /> Max {participationType}s *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={totalCapacity}
                  onChange={(e) => setTotalCapacity(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-slate-400" /> Entry Fee (₹) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
            </div>

            {/* Payment Method & Secured Scanner Upload (Only for Paid Events) */}
            {Number(feeAmount) > 0 ? (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                        Payment Collection Method *
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <Lock className="w-2.5 h-2.5" /> SSL Verified
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Choose how athletes pay ₹{Number(feeAmount)}: UPI QR Scanner, Razorpay Gateway, or Both.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Method Selector Pills */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentCollectionMethod('upi_qr')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      paymentCollectionMethod === 'upi_qr'
                        ? 'border-2 border-emerald-600 bg-white shadow-xs'
                        : 'border-slate-200 bg-white/70 hover:border-emerald-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-slate-900">UPI QR Scanner</div>
                    <div className="text-[10px] text-slate-500">Upload your QR code</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentCollectionMethod('razorpay')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      paymentCollectionMethod === 'razorpay'
                        ? 'border-2 border-emerald-600 bg-white shadow-xs'
                        : 'border-slate-200 bg-white/70 hover:border-emerald-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-slate-900">Razorpay Gateway</div>
                    <div className="text-[10px] text-slate-500">Cards, UPI, NetBanking</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentCollectionMethod('both')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      paymentCollectionMethod === 'both'
                        ? 'border-2 border-emerald-600 bg-white shadow-xs'
                        : 'border-slate-200 bg-white/70 hover:border-emerald-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-slate-900">Both Methods</div>
                    <div className="text-[10px] text-slate-500">Razorpay + QR Scanner</div>
                  </button>
                </div>

                {paymentCollectionMethod === 'razorpay' ? (
                  <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2">
                    <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Razorpay Gateway Selected (No QR Upload Needed)
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Athletes will pay ₹{Number(feeAmount)} directly via Razorpay (UPI, Cards, NetBanking) and you will be notified immediately.
                    </p>
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Payee / Organization Name
                      </label>
                      <input
                        type="text"
                        value={paymentAccountName}
                        onChange={(e) => setPaymentAccountName(e.target.value)}
                        placeholder="e.g. Sports Council / Organizer Name"
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
                      />
                    </div>
                  </div>
                ) : (
                  <>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Payee / Account Holder Name
                    </label>
                    <input
                      type="text"
                      value={paymentAccountName}
                      onChange={(e) => setPaymentAccountName(e.target.value)}
                      placeholder="e.g. Sports Council / Organizer Name"
                      className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Official UPI ID (Optional for copy-pay)
                    </label>
                    <input
                      type="text"
                      value={paymentUpiId}
                      onChange={(e) => setPaymentUpiId(e.target.value)}
                      placeholder="e.g. sportsboard@sbi"
                      className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-hidden font-mono"
                    />
                  </div>
                </div>

                <input
                  ref={qrInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleQrFileChange}
                  className="hidden"
                />

                {!paymentQrUrl ? (
                  <button
                    type="button"
                    disabled={uploadingQr}
                    onClick={() => qrInputRef.current?.click()}
                    className="w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-emerald-300 bg-white hover:bg-emerald-50/50 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {uploadingQr ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Uploading Secured QR Scanner...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" /> Upload Payment QR Scanner (PNG / JPG / WEBP) *
                      </>
                    )}
                  </button>
                ) : (
                  <div className="flex items-center gap-4 bg-white border border-emerald-200 rounded-xl p-3">
                    <img
                      src={paymentQrUrl}
                      alt="Payment QR Scanner"
                      className="w-20 h-20 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Payment Scanner Uploaded & Ready
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Athletes will scan this QR to pay ₹{Number(feeAmount)} and submit their UTR transaction ID.
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => qrInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          Replace QR
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentQrUrl('');
                            setPaymentQrPublicId('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {qrError && (
                  <div className="text-[11px] text-rose-700 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {qrError}
                  </div>
                )}
                  </>
                )}
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex items-center gap-2.5 text-xs text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Free Registration (₹0):</strong> No payment scanner is required. Athletes can register directly without payment.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Age Group *
                </label>
                <input
                  type="text"
                  required
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                  placeholder="e.g., U-21 / Open"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Gender Category *
                </label>
                <select
                  value={genderCategory}
                  onChange={(e) => setGenderCategory(e.target.value as 'Open' | 'Men' | 'Women' | 'Mixed')}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                >
                  {GENDER_LIST.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" /> Contact Info *
                </label>
                <input
                  type="text"
                  required
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="Phone / Desk Email"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" /> Eligibility Criteria *
              </label>
              <input
                type="text"
                required
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value)}
                placeholder="e.g., Enrolled college athletes with valid ID card & medical clearance"
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-hidden"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingMedia}
              className="flex-1 btn-shine btn-interactive py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-600/25 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {isEdit ? 'Save Event Changes' : 'Create & Submit for Approval'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
