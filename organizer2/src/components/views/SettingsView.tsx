import React, { useEffect, useState } from 'react';
import { ShieldCheck, Save, LogOut } from 'lucide-react';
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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured() || !db || !user?.uid) return;
    getDoc(doc(db, 'organizerProfiles', user.uid))
      .then((snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setDisplayName(d.displayName || user.displayName || '');
          setOrganization(d.organization || '');
          setPhone(d.phone || '');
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
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Organizer profile saved to Firestore.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Organizer Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your verified organizer profile and Firebase session.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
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

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">Organizer Name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Tournament Director Name"
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">Authorized Organization / College</label>
          <input
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="e.g., State University Sports Council"
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">Official Desk Phone</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-interactive inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Organizer Profile'}
        </button>
      </form>
    </div>
  );
};
