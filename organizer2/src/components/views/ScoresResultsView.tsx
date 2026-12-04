import React, { useEffect, useState } from 'react';
import { Trophy, Play, CheckCircle2 } from 'lucide-react';
import { auth } from '../../firebase/config';
import {
  subscribeToOrganizerFixtures,
  updateOrganizerFixture,
  type FixtureRecord,
} from '../../services/organizerFirestoreService';

interface ScoresResultsViewProps {
  showToast: (msg: string) => void;
}

export const ScoresResultsView: React.FC<ScoresResultsViewProps> = ({ showToast }) => {
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);

  useEffect(() => {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) {
      setFixtures([]);
      return;
    }
    return subscribeToOrganizerFixtures(uid, setFixtures);
  }, [auth?.currentUser?.uid]);

  const handleScoreChange = async (fx: FixtureRecord, team: 'A' | 'B', delta: number) => {
    const nextA = team === 'A' ? Math.max(0, fx.scoreA + delta) : fx.scoreA;
    const nextB = team === 'B' ? Math.max(0, fx.scoreB + delta) : fx.scoreB;
    const res = await updateOrganizerFixture(fx.id, { scoreA: nextA, scoreB: nextB, status: 'Live' });
    if (!res.success) showToast(res.error || 'Score update failed.');
  };

  const handleStatus = async (fx: FixtureRecord, status: 'Live' | 'Completed') => {
    const res = await updateOrganizerFixture(fx.id, { status });
    if (res.success) showToast(`Match marked ${status}.`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Live Scores & Results</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Update match scores in real time against Firestore fixtures.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fixtures.map((fx) => (
          <div key={fx.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-blue-600">{fx.eventTitle} • {fx.round}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                {fx.status}
              </span>
            </div>

            <div className="grid grid-cols-3 items-center text-center gap-2">
              <div>
                <div className="font-bold text-slate-900 text-sm truncate">{fx.participantA}</div>
                <div className="text-3xl font-extrabold text-slate-900 my-1">{fx.scoreA}</div>
                <div className="flex justify-center gap-1">
                  <button
                    onClick={() => handleScoreChange(fx, 'A', -1)}
                    className="px-2 py-1 text-xs font-bold bg-slate-100 rounded-lg cursor-pointer"
                  >
                    -1
                  </button>
                  <button
                    onClick={() => handleScoreChange(fx, 'A', 1)}
                    className="px-2 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>

              <div className="text-xs font-extrabold text-slate-400">VS</div>

              <div>
                <div className="font-bold text-slate-900 text-sm truncate">{fx.participantB}</div>
                <div className="text-3xl font-extrabold text-slate-900 my-1">{fx.scoreB}</div>
                <div className="flex justify-center gap-1">
                  <button
                    onClick={() => handleScoreChange(fx, 'B', -1)}
                    className="px-2 py-1 text-xs font-bold bg-slate-100 rounded-lg cursor-pointer"
                  >
                    -1
                  </button>
                  <button
                    onClick={() => handleScoreChange(fx, 'B', 1)}
                    className="px-2 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => handleStatus(fx, 'Live')}
                className="flex-1 py-2 text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded-xl cursor-pointer inline-flex items-center justify-center gap-1"
              >
                <Play className="w-3.5 h-3.5" /> Set Live
              </button>
              <button
                onClick={() => handleStatus(fx, 'Completed')}
                className="flex-1 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl cursor-pointer inline-flex items-center justify-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Finalize Result
              </button>
            </div>
          </div>
        ))}

        {fixtures.length === 0 && (
          <div className="col-span-full bg-white rounded-2xl border border-slate-200 py-14 text-center text-xs text-slate-400">
            <Trophy className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            Schedule fixtures first to record live scores and results.
          </div>
        )}
      </div>
    </div>
  );
};
