import React, { useState } from 'react';
import { X, Flag, CheckCircle2 } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../../firebase/config';

interface ReportFairnessModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast: (msg: string) => void;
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
    label: 'Eligibility / Age / Identity Fraud',
    desc: 'Impersonation or ineligible participant competing',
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
  showToast,
}) => {
  const [category, setCategory] = useState<string>('misleading_record');
  const [targetName, setTargetName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
      showToast('Please sign in with Firebase Auth to submit a fairness report.');
      return;
    }
    if (!targetName.trim() || !description.trim()) return;

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: auth.currentUser.uid,
        reporterRole: 'organizer',
        reporterName: auth.currentUser.displayName || 'Organizer',
        reporterEmail: auth.currentUser.email || '',
        category,
        priority: category === 'fake_tournament' || category === 'harassment' ? 'urgent' : 'high',
        targetEntityId: 'organizer_portal',
        targetEntityName: targetName.trim(),
        description: description.trim(),
        status: 'open',
        createdAt: serverTimestamp(),
      });
      showToast('Fairness report submitted to Admin Console for verification.');
      setTargetName('');
      setDescription('');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit report.');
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
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Report Fairness / Integrity Issue</h2>
              <p className="text-[11px] text-slate-500">Sent directly to Admin Console for verification</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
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
                name="orgReportCategory"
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
          <label className="font-bold text-slate-700 block mb-1">Target Event / Athlete / Team *</label>
          <input
            type="text"
            required
            value={targetName}
            onChange={(e) => setTargetName(e.target.value)}
            placeholder="e.g., Athlete / Team / Event Name"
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
            placeholder="Provide details so Admin can investigate..."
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
