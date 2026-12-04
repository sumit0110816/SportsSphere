import React, { useEffect, useState } from 'react';
import { X, Flag, CheckCircle2, LogIn } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { auth, db, googleProvider, isFirebaseConfigured } from '../../firebase/config';

interface ReportFairnessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast: (title: string, msg?: string, type?: 'success' | 'info' | 'warning') => void;
}

const FAIRNESS_OPTIONS = [
  {
    value: 'misleading_record',
    label: 'Unfair Match / Scoring Bias',
    desc: 'Manipulated results, biased officiating, or altered leaderboard',
  },
  {
    value: 'fake_tournament',
    label: 'Fake or Fraudulent Tournament',
    desc: 'Misleading event details, fake organizer, or fee scam',
  },
  {
    value: 'fake_profile',
    label: 'Eligibility / Age / Coach Credential Fraud',
    desc: 'Fake coach certification, impersonation, or ineligible athlete',
  },
  {
    value: 'harassment',
    label: 'Harassment / Unsportsmanlike Conduct',
    desc: 'Abuse, threats, or serious code of conduct violation',
  },
] as const;

export const ReportFairnessModal: React.FC<ReportFairnessModalProps> = ({
  isOpen,
  onClose,
  onToast,
}) => {
  const [targetRole, setTargetRole] = useState<'coach' | 'athlete' | 'organizer' | 'event'>('coach');
  const [category, setCategory] = useState<string>('misleading_record');
  const [targetName, setTargetName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [authUser, setAuthUser] = useState(() => auth?.currentUser || null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!auth) return;
    setAuthUser(auth.currentUser);
    return auth.onAuthStateChanged((u) => setAuthUser(u));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSignIn = async (google = false) => {
    if (!auth) return;
    setAuthError('');
    try {
      if (google && googleProvider) {
        await signInWithPopup(auth, googleProvider);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
      onToast('Auth Required', 'Please sign in with Firebase Auth first.', 'warning');
      return;
    }
    if (!targetName.trim() || !description.trim()) return;

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: auth.currentUser.uid,
        reporterRole: 'coach',
        reporterName: auth.currentUser.displayName || 'Coach',
        reporterEmail: auth.currentUser.email || '',
        targetRole,
        category,
        priority: category === 'fake_tournament' || category === 'harassment' ? 'urgent' : 'high',
        targetEntityId: `${targetRole}_report`,
        targetEntityName: `${targetName.trim()} (${targetRole})`,
        description: description.trim(),
        status: 'open',
        createdAt: serverTimestamp(),
      });
      onToast('Report Submitted', 'Sent to Admin Console for fairness verification.', 'success');
      setTargetName('');
      setDescription('');
      onClose();
    } catch (err) {
      onToast('Report Failed', err instanceof Error ? err.message : 'Could not submit.', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Report Fairness / Integrity Issue</h2>
              <p className="text-[11px] text-slate-500">Coach-to-Coach, Athlete, or Event review by Admin</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!authUser && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2 text-xs">
            <div className="font-bold text-amber-800 flex items-center gap-1.5">
              <LogIn className="w-3.5 h-3.5" /> Sign in with Firebase Auth to submit report
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 outline-hidden"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 outline-hidden"
              />
            </div>
            {authError && <p className="text-rose-600 font-semibold">{authError}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={() => handleSignIn(false)} className="px-3 py-1 bg-blue-600 text-white rounded-lg font-bold cursor-pointer">Sign In</button>
              <button type="button" onClick={() => handleSignIn(true)} className="px-3 py-1 bg-white border border-slate-300 rounded-lg font-bold cursor-pointer">Google Sign In</button>
            </div>
          </div>
        )}

        <div className="text-xs">
          <label className="font-bold text-slate-700 block mb-1">Who / What are you reporting? *</label>
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value as any)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold outline-hidden"
          >
            <option value="coach">Coach (Coach-to-Coach Report)</option>
            <option value="athlete">Athlete</option>
            <option value="organizer">Organizer</option>
            <option value="event">Tournament / Match</option>
          </select>
        </div>

        <div className="space-y-2 text-xs">
          <label className="font-bold text-slate-700 block">Select Reason *</label>
          {FAIRNESS_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <input
                type="radio"
                name="coachReportCategory"
                value={opt.value}
                checked={category === opt.value}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-0.5"
              />
              <div>
                <div className="font-bold text-slate-900">{opt.label}</div>
                <div className="text-[11px] text-slate-500">{opt.desc}</div>
              </div>
            </label>
          ))}
        </div>

        <div className="text-xs">
          <label className="font-bold text-slate-700 block mb-1">Name of Coach / Athlete / Event *</label>
          <input
            type="text"
            required
            value={targetName}
            onChange={(e) => setTargetName(e.target.value)}
            placeholder="e.g., Coach Name or Athlete Name"
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
          />
        </div>

        <div className="text-xs">
          <label className="font-bold text-slate-700 block mb-1">Details for Admin Review *</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened so Admin can verify..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 outline-hidden"
          />
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 text-xs font-bold bg-slate-100 text-slate-700 rounded-xl cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2.5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  );
};
