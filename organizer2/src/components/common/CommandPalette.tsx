import React, { useState, useEffect, useRef } from 'react';
import { Search, ArrowRight, Plus, Trophy, Users, Calendar, MapPin } from 'lucide-react';
import { ViewId, RegistrationApplicant } from '../../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: ViewId) => void;
  onOpenCreateModal: () => void;
  pendingCount: number;
  registrations?: RegistrationApplicant[];
  onSelectAthlete?: (reg: RegistrationApplicant) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onOpenCreateModal,
  pendingCount,
  registrations = [],
  onSelectAthlete,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const actions = [
    {
      id: 'registrations',
      title: `Review Pending Registrations (${pendingCount})`,
      desc: 'Document verification & athlete passes triage queue',
      action: () => {
        onNavigate('registrations');
        onClose();
      },
      icon: Users,
      type: 'Jump',
    },
    {
      id: 'create',
      title: 'Create New Sports Event',
      desc: 'Set up rules, capacities, venues, and registration fees',
      action: () => {
        onClose();
        onOpenCreateModal();
      },
      icon: Plus,
      type: 'Action',
    },
    {
      id: 'venues',
      title: 'Check Venue Availability',
      desc: 'Inspect Main Ground, Indoor Stadium & Track Field',
      action: () => {
        onNavigate('venues');
        onClose();
      },
      icon: MapPin,
      type: 'Jump',
    },
  ];

  const q = query.trim().toLowerCase();
  const filtered = actions.filter((item) =>
    item.title.toLowerCase().includes(q) ||
    item.desc.toLowerCase().includes(q)
  );

  const matchedAthletes = q
    ? registrations
        .filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            (r.email || '').toLowerCase().includes(q) ||
            (r.sport || '').toLowerCase().includes(q) ||
            (r.teamOrCollege || '').toLowerCase().includes(q) ||
            (r.tournament || '').toLowerCase().includes(q) ||
            (r.registrationId || r.id).toLowerCase().includes(q)
        )
        .slice(0, 6)
    : [];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-0 z-10 flex items-start justify-center pt-20 p-4">
        <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 animate-fade-in text-xs">
          <div className="relative flex items-center mb-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search athletes, events, or actions... (e.g. fixtures, scores)"
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 outline-hidden focus:border-blue-500 focus:bg-white transition-all text-slate-900"
              onKeyDown={(e) => {
                if (e.key === 'Escape') onClose();
                if (e.key === 'Enter' && filtered.length > 0) {
                  filtered[0].action();
                }
              }}
            />
          </div>

          <div className="space-y-1 max-h-72 overflow-y-auto">
            {matchedAthletes.length > 0 && (
              <div className="mb-2">
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Athletes ({matchedAthletes.length})
                </div>
                {matchedAthletes.map((reg) => (
                  <button
                    key={reg.id}
                    onClick={() => {
                      if (onSelectAthlete) {
                        onSelectAthlete(reg);
                      } else {
                        onNavigate('athletes');
                      }
                      onClose();
                    }}
                    className="w-full p-2.5 hover:bg-emerald-50/80 rounded-xl cursor-pointer flex justify-between items-center transition-colors text-left group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                        {reg.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 truncate">{reg.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {reg.sport || 'Athletics'} • {reg.tournament} • {reg.teamOrCollege}
                        </div>
                      </div>
                    </div>
                    <span className="text-emerald-700 font-semibold text-[11px] px-2 py-0.5 rounded bg-emerald-50 shrink-0">
                      Athlete ↵
                    </span>
                  </button>
                ))}
              </div>
            )}
            {filtered.length === 0 && matchedAthletes.length === 0 ? (
              <div className="py-6 text-center text-slate-400">
                No matching results found for "{query}"
              </div>
            ) : (
              filtered.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={item.action}
                    className="w-full p-2.5 hover:bg-blue-50/80 active:bg-blue-100/70 rounded-xl cursor-pointer flex justify-between items-center transition-colors text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center group-hover:bg-blue-100 group-hover:text-blue-600 transition-colors">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 group-hover:text-blue-900">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 leading-tight">
                          {item.desc}
                        </div>
                      </div>
                    </div>
                    <span className="text-slate-400 font-medium text-[11px] px-2 py-0.5 rounded bg-slate-100 group-hover:bg-blue-100 group-hover:text-blue-700">
                      {item.type} ↵
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>Use ↑↓ to navigate</span>
            <span>Press ESC to exit</span>
          </div>
        </div>
      </div>
    </div>
  );
};
