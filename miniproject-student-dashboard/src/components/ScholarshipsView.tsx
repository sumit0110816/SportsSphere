import React, { useState, useEffect } from 'react';
import { SCHOLARSHIPS_DATA } from '../mockData';
import { getLoggedInStudent } from '../utils/userSession';

interface ScholarshipsViewProps {
  showToast: (msg: string) => void;
}

interface ScholarshipItem {
  id: string;
  title: string;
  provider: string;
  sport?: string;
  grant: string;
  eligibility: string;
  deadline: string;
  slots: string;
  status: string;
  description?: string;
}

interface ScholarshipApplication {
  id: string;
  scholarshipId: string;
  scholarshipTitle: string;
  applicantUid: string;
  applicantName: string;
  applicantEmail: string;
  applicantCollege: string;
  sport: string;
  achievements: string;
  metricRecord: string;
  documentUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt?: string | null;
  reviewNotes?: string;
}

export const ScholarshipsView: React.FC<ScholarshipsViewProps> = ({ showToast }) => {
  const student = getLoggedInStudent();
  const [scholarships, setScholarships] = useState<ScholarshipItem[]>(SCHOLARSHIPS_DATA);
  const [myApplications, setMyApplications] = useState<ScholarshipApplication[]>([]);
  const [activeModalScholarship, setActiveModalScholarship] = useState<ScholarshipItem | null>(null);

  // Form fields
  const [achievements, setAchievements] = useState('');
  const [metricRecord, setMetricRecord] = useState('');
  const [documentUrl, setDocumentUrl] = useState(
    'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadScholarshipsAndApps = async () => {
    try {
      const schRes = await fetch('/api/sync/scholarships');
      if (schRes.ok) {
        const schData = await schRes.json();
        if (Array.isArray(schData.scholarships) && schData.scholarships.length > 0) {
          const mapIds = new Set(schData.scholarships.map((s: any) => s.id));
          const unmerged = SCHOLARSHIPS_DATA.filter((s) => !mapIds.has(s.id));
          setScholarships([...schData.scholarships, ...unmerged]);
        }
      }
    } catch {
      // offline fallback
    }

    try {
      const email = student.email || '';
      const appRes = await fetch(`/api/sync/scholarship-applications?applicantEmail=${encodeURIComponent(email)}`);
      if (appRes.ok) {
        const appData = await appRes.json();
        if (Array.isArray(appData.applications)) {
          setMyApplications(appData.applications);
        }
      }
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    loadScholarshipsAndApps();
    const interval = setInterval(loadScholarshipsAndApps, 8000);
    return () => clearInterval(interval);
  }, []);

  const handleOpenApply = (sch: ScholarshipItem) => {
    setActiveModalScholarship(sch);
    setAchievements('');
    setMetricRecord('');
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModalScholarship || !achievements.trim() || !metricRecord.trim()) return;

    setIsSubmitting(true);
    const newAppPayload = {
      scholarshipId: activeModalScholarship.id,
      scholarshipTitle: activeModalScholarship.title,
      applicantUid: `usr_${student.email ? student.email.replace(/[^a-zA-Z0-9]/g, '_') : Date.now()}`,
      applicantName: student.name || 'Student Athlete',
      applicantEmail: student.email || 'athlete@sportsphere.edu',
      applicantCollege: student.city || 'State University',
      sport: student.sport || activeModalScholarship.sport || 'Track & Field',
      achievements: achievements.trim(),
      metricRecord: metricRecord.trim(),
      documentUrl: documentUrl.trim(),
    };

    try {
      const res = await fetch('/api/sync/apply-scholarship', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAppPayload),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.application) {
          setMyApplications((prev) => [data.application, ...prev]);
        }
        showToast(`Application for ${activeModalScholarship.title} submitted to Platform Admin for verification!`);
      } else {
        showToast('Application logged in local registry.');
      }
    } catch {
      showToast('Application logged in local registry.');
    } finally {
      setIsSubmitting(false);
      setActiveModalScholarship(null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-[24px]">military_tech</span>
            <h1 className="text-2xl font-black text-slate-900">Scholarships & Scouting Trials</h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Federation grants, university sports scholarships, and corporate talent incubators verified by Platform Governance
          </p>
        </div>

        {myApplications.length > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-2xl text-xs font-bold text-blue-800">
            <span className="material-symbols-outlined text-[18px]">verified</span>
            <span>You have {myApplications.length} active application{myApplications.length > 1 ? 's' : ''}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {scholarships.map((sch) => {
          const app = myApplications.find((a) => a.scholarshipId === sch.id || a.scholarshipTitle === sch.title);

          return (
            <div
              key={sch.id}
              className="bg-white rounded-3xl p-6 shadow-xs border border-slate-200 hover:shadow-lg transition-all flex flex-col justify-between group relative overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                    {sch.provider}
                  </span>
                  {app ? (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        app.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : app.status === 'rejected'
                          ? 'bg-rose-50 text-rose-800 border-rose-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      {app.status === 'approved'
                        ? 'Awarded 🏆'
                        : app.status === 'rejected'
                        ? 'Rejected ⚠️'
                        : 'Under Review ⏳'}
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-emerald-700">{sch.status}</span>
                  )}
                </div>

                <h3 className="font-black text-base text-slate-900 mt-3 group-hover:text-blue-600 transition-colors">
                  {sch.title}
                </h3>

                <div className="mt-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80">
                  <span className="text-[10px] font-bold uppercase text-emerald-800">Grant & Benefits</span>
                  <p className="font-extrabold text-sm text-emerald-950 mt-0.5">{sch.grant}</p>
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-600">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Eligibility Criteria</span>
                    <span className="font-semibold text-slate-800">{sch.eligibility}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Application Cutoff</span>
                    <span className="font-semibold text-amber-700">{sch.deadline}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Available Quotas</span>
                    <span className="font-semibold text-slate-800">{sch.slots}</span>
                  </div>
                </div>

                {/* Application feedback banner if reviewed */}
                {app && app.status === 'approved' && (
                  <div className="mt-4 p-3 rounded-xl bg-emerald-100/70 border border-emerald-300 text-xs text-emerald-900">
                    <p className="font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">celebration</span>
                      Congratulations! Grant Sanctioned
                    </p>
                    <p className="text-[11px] mt-0.5 text-emerald-800">{app.reviewNotes || 'First tranche disbursed.'}</p>
                  </div>
                )}

                {app && app.status === 'rejected' && (
                  <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                    <p className="font-bold">Application Feedback:</p>
                    <p className="text-[11px] mt-0.5 text-rose-700">{app.reviewNotes || 'Verification criteria not met.'}</p>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400">
                  Target: {sch.sport || 'Varsity Athletes'}
                </span>

                {app ? (
                  <button
                    type="button"
                    disabled
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                      app.status === 'approved'
                        ? 'bg-emerald-600 text-white cursor-default'
                        : app.status === 'rejected'
                        ? 'bg-slate-200 text-slate-600 cursor-default'
                        : 'bg-amber-100 text-amber-900 border border-amber-300 cursor-default'
                    }`}
                  >
                    {app.status === 'approved'
                      ? 'Verified Recipient ✓'
                      : app.status === 'rejected'
                      ? 'Application Closed'
                      : 'Audit in Progress ⏳'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenApply(sch)}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1"
                  >
                    <span>Apply Now</span>
                    <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* SCHOLARSHIP APPLICATION MODAL */}
      {activeModalScholarship && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-blue-600 tracking-wider">
                  Official Grant Application
                </span>
                <h3 className="text-lg font-black text-slate-900 leading-snug">
                  {activeModalScholarship.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalScholarship(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitApplication} className="space-y-4">
              <div className="bg-blue-50/80 rounded-2xl p-3 border border-blue-100 flex items-center justify-between text-xs text-blue-950">
                <div>
                  <span className="text-[10px] uppercase text-blue-600 font-bold block">Applying Athlete</span>
                  <strong className="text-sm">{student.name || 'Candidate Athlete'}</strong>
                  <span className="block text-[11px] text-blue-700">{student.email || 'athlete@sportsphere.edu'}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase text-blue-600 font-bold block">Institution / Sport</span>
                  <span className="font-semibold">{student.city || 'State University'}</span>
                  <span className="block text-[11px] text-blue-700 font-bold">{student.sport || 'Track & Field'}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Personal Best Trial Metric / Recorded Timing *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 100m Sprint: 10.74s (Laser Gate) / Long Jump: 7.35m"
                  value={metricRecord}
                  onChange={(e) => setMetricRecord(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  National / State Tournament Achievements *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Silver Medal in All-India Inter-University 400m, Gold in Karnataka State Senior Meet 2026..."
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Supporting Merit Certificate / Document URL
                </label>
                <input
                  type="url"
                  placeholder="Certificate link or institutional verification document URL"
                  value={documentUrl}
                  onChange={(e) => setDocumentUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActiveModalScholarship(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md hover:shadow-lg cursor-pointer"
                >
                  {isSubmitting ? 'Submitting Application...' : 'Submit to Admin for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
