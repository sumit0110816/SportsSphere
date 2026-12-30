import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Save,
  LogOut,
  Bell,
  Building2,
  CreditCard,
  MapPin,
  Mail,
  Phone,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { signOut, updateProfile } from 'firebase/auth';
import { auth, db, isFirebaseConfigured } from '../../firebase/config';

interface SettingsViewProps {
  showToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ showToast }) => {
  const user = auth?.currentUser;
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [supportEmail, setSupportEmail] = useState(user?.email || '');
  const [city, setCity] = useState('');
  const [defaultUpiId, setDefaultUpiId] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<'Verified' | 'Pending'>('Verified');

  // Notification & workflow preferences
  const [notifyNewReg, setNotifyNewReg] = useState(true);
  const [notifyPayments, setNotifyPayments] = useState(true);
  const [notifyAdminUpdates, setNotifyAdminUpdates] = useState(true);
  const [autoEmailReceipts, setAutoEmailReceipts] = useState(false);

  const [saving, setSaving] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured() || !db || !user?.uid) return;
    getDoc(doc(db, 'organizerProfiles', user.uid))
      .then((snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setDisplayName(d.displayName || user.displayName || '');
          setOrganization(d.organization || '');
          setPhone(d.phone || '');
          setSupportEmail(d.supportEmail || user.email || '');
          setCity(d.city || '');
          setDefaultUpiId(d.defaultUpiId || '');
          setVerificationStatus(d.verificationStatus === 'Pending' ? 'Pending' : 'Verified');
          if (d.preferences) {
            setNotifyNewReg(d.preferences.notifyNewReg ?? true);
            setNotifyPayments(d.preferences.notifyPayments ?? true);
            setNotifyAdminUpdates(d.preferences.notifyAdminUpdates ?? true);
            setAutoEmailReceipts(d.preferences.autoEmailReceipts ?? false);
          }
        }
      })
      .catch(() => {});
  }, [user?.uid]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
      showToast('Sign in with Firebase Auth to save organizer settings.');
      return;
    }
    setSaving(true);
    try {
      if (displayName.trim()) {
        await updateProfile(auth.currentUser, { displayName: displayName.trim() });
      }
      await setDoc(
        doc(db, 'organizerProfiles', auth.currentUser.uid),
        {
          uid: auth.currentUser.uid,
          email: auth.currentUser.email || '',
          displayName: displayName.trim(),
          organization: organization.trim(),
          phone: phone.trim(),
          supportEmail: supportEmail.trim(),
          city: city.trim(),
          defaultUpiId: defaultUpiId.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      window.dispatchEvent(new Event('organizer-profile-updated'));
      showToast('Organizer profile saved to Firestore.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
      showToast('Sign in with Firebase Auth to save preferences.');
      return;
    }
    setSavingPrefs(true);
    try {
      await setDoc(
        doc(db, 'organizerProfiles', auth.currentUser.uid),
        {
          preferences: {
            notifyNewReg,
            notifyPayments,
            notifyAdminUpdates,
            autoEmailReceipts,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Notification preferences saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Organizer Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your verified organizer profile, payout defaults, notification preferences, and Firebase session.
        </p>
      </div>

      {/* Row 1: Full-Width Profile & Contact Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
            <ShieldCheck className="w-4 h-4" />
            {user ? `Signed in as ${user.email}` : 'Not signed into Firebase Auth'}
          </div>
          {user && (
            <button
              type="button"
              onClick={() => signOut(auth!)}
              className="text-xs font-bold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Organizer Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tournament Director Name"
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Authorized Organization / College
              </label>
              <div className="relative">
                <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="e.g., State University Sports Council"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 outline-hidden focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Official Desk Phone</label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 outline-hidden focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Athlete Support Email</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="desk@college.edu"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 outline-hidden focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">City / District</label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g., Belagavi, Karnataka"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 outline-hidden focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Default UPI ID (for Events)</label>
              <div className="relative">
                <CreditCard className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={defaultUpiId}
                  onChange={(e) => setDefaultUpiId(e.target.value)}
                  placeholder="e.g., sports@ybl"
                  className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 outline-hidden focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>
          </div>

        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-interactive inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Organizer Profile'}
          </button>
        </div>
      </form>

      {/* Row 2: Verification Status & Notification Preferences Side by Side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        {/* Verification Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">Verification & Role</h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" />
                {verificationStatus}
              </span>
            </div>
            <div className="space-y-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Account Role</span>
                <span className="font-bold text-slate-800 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-slate-400" /> Organizer
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Organization</span>
                <span className="font-semibold text-slate-800 truncate">{organization || 'Not set'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Firebase UID</span>
                <code className="text-[10px] font-mono text-slate-600 truncate max-w-[140px]">
                  {user?.uid || '—'}
                </code>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Role permissions and official verification status are managed by Platform Admins.
            </p>
          </div>

          {/* Notification Preferences Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-extrabold text-slate-900">Notification Preferences</h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="flex items-center justify-between gap-2 cursor-pointer p-2 rounded-xl hover:bg-slate-50">
                <span className="font-medium text-slate-700">New athlete registrations</span>
                <input
                  type="checkbox"
                  checked={notifyNewReg}
                  onChange={(e) => setNotifyNewReg(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer p-2 rounded-xl hover:bg-slate-50">
                <span className="font-medium text-slate-700">UPI payment & UTR receipts</span>
                <input
                  type="checkbox"
                  checked={notifyPayments}
                  onChange={(e) => setNotifyPayments(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer p-2 rounded-xl hover:bg-slate-50">
                <span className="font-medium text-slate-700">Admin approval updates</span>
                <input
                  type="checkbox"
                  checked={notifyAdminUpdates}
                  onChange={(e) => setNotifyAdminUpdates(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer p-2 rounded-xl hover:bg-slate-50">
                <span className="font-medium text-slate-700">Daily registration summary</span>
                <input
                  type="checkbox"
                  checked={autoEmailReceipts}
                  onChange={(e) => setAutoEmailReceipts(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={savingPrefs}
              onClick={handleSavePreferences}
              className="w-full py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
      </div>
    </div>
  );
};
