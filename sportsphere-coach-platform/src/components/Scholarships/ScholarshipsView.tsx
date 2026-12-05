import React, { useEffect, useState } from 'react';
import { Award, ShieldCheck, Calendar, FileText, Share2 } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../../firebase/config';

interface ScholarshipItem {
  id: string;
  title: string;
  provider: string;
  schemeCode?: string;
  authorityType?: string;
  sport: string;
  grant: string;
  eligibility: string;
  ageLimit?: string;
  incomeLimit?: string;
  requiredDocuments?: string[];
  deadline: string;
  slots: string;
  status: string;
}

interface ScholarshipsViewProps {
  onShowToast: (title: string, msg?: string, type?: 'success' | 'info' | 'warning') => void;
}

export const ScholarshipsView: React.FC<ScholarshipsViewProps> = ({ onShowToast }) => {
  const [scholarships, setScholarships] = useState<ScholarshipItem[]>([]);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    if (isFirebaseConfigured() && db) {
      unsub = onSnapshot(collection(db, 'scholarships'), (snap) => {
        const fsItems: ScholarshipItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ScholarshipItem, 'id'>),
        }));
        setScholarships((prev) => {
          const fsIds = new Set(fsItems.map((s) => s.id));
          return [...fsItems, ...prev.filter((p) => !fsIds.has(p.id))];
        });
      });
    }

    fetch('/api/sync/scholarships')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.scholarships) {
          setScholarships((prev) => {
            const ids = new Set(prev.map((s) => s.id));
            return [...prev, ...data.scholarships.filter((s: ScholarshipItem) => !ids.has(s.id))];
          });
        }
      })
      .catch(() => {});

    return () => unsub?.();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 space-y-5">
      <div className="pt-2">
        <h1 className="text-xl font-extrabold text-slate-900">Sports Scholarships & Govt Grants</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Review active government fellowships, eligibility rules, and mandatory documents to guide your athletes.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {scholarships.map((sch) => (
          <div
            key={sch.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {sch.status || 'Open'}
                </span>
                {sch.schemeCode && (
                  <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                    {sch.schemeCode}
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-extrabold text-slate-900 text-sm leading-snug">{sch.title}</h2>
                <p className="text-xs font-semibold text-blue-600 mt-0.5">{sch.provider}</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div className="text-[10px] font-bold uppercase text-slate-400">Grant Award</div>
                <div className="font-extrabold text-slate-900 mt-0.5">{sch.grant}</div>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <div><strong>Sport:</strong> {sch.sport}</div>
                <div><strong>Eligibility:</strong> {sch.eligibility}</div>
                {(sch.ageLimit || sch.incomeLimit) && (
                  <div className="text-[11px] text-slate-500">
                    Age: {sch.ageLimit || 'Open'} • Income: {sch.incomeLimit || 'Govt norms'}
                  </div>
                )}
                <div className="flex items-center gap-1 text-[11px] text-amber-700 font-semibold pt-1">
                  <Calendar className="w-3.5 h-3.5" /> Cutoff: {sch.deadline} ({sch.slots})
                </div>
              </div>

              {Array.isArray(sch.requiredDocuments) && sch.requiredDocuments.length > 0 && (
                <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-3 text-[11px] space-y-1">
                  <div className="font-bold text-blue-900 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" /> Required Govt Documents ({sch.requiredDocuments.length})
                  </div>
                  <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                    {sch.requiredDocuments.slice(0, 4).map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <button
              onClick={() =>
                onShowToast('Shared with Roster', `Recommended "${sch.title}" to eligible athletes.`, 'success')
              }
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" /> Recommend to Athletes
            </button>
          </div>
        ))}

        {scholarships.length === 0 && (
          <div className="col-span-full bg-white rounded-2xl border border-slate-200 py-14 text-center text-xs text-slate-400">
            <Award className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            No active scholarships published yet.
          </div>
        )}
      </div>
    </div>
  );
};
