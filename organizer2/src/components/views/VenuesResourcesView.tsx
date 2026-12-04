import React, { useEffect, useState } from 'react';
import { MapPin, Plus, Users } from 'lucide-react';
import { auth } from '../../firebase/config';
import {
  subscribeToOrganizerVenues,
  createOrganizerVenue,
  type VenueRecord,
} from '../../services/organizerFirestoreService';

interface VenuesResourcesViewProps {
  showToast: (msg: string) => void;
}

export const VenuesResourcesView: React.FC<VenuesResourcesViewProps> = ({ showToast }) => {
  const [venues, setVenues] = useState<VenueRecord[]>([]);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [sportType, setSportType] = useState('Football');
  const [capacity, setCapacity] = useState('500');

  useEffect(() => {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) {
      setVenues([]);
      return;
    }
    return subscribeToOrganizerVenues(uid, setVenues);
  }, [auth?.currentUser?.uid]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !location.trim()) return;
    const res = await createOrganizerVenue({
      name: name.trim(),
      location: location.trim(),
      sportType,
      capacity: Number(capacity) || 100,
      status: 'Available',
    });
    if (res.success) {
      showToast('Venue added to Firestore.');
      setName('');
      setLocation('');
    } else {
      showToast(res.error || 'Could not add venue.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Venues & Resources</h1>
        <p className="text-xs text-slate-500 mt-0.5">Manage grounds, indoor courts, and facility capacity.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleAdd}
          className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3 self-start"
        >
          <h2 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-blue-600" /> Add Venue
          </h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Venue / Stadium Name"
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
          />
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City / Campus Address"
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={sportType}
              onChange={(e) => setSportType(e.target.value)}
              placeholder="Sport Type"
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
            />
            <input
              type="number"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="Capacity"
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            Save Venue
          </button>
        </form>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {venues.map((v) => (
            <div key={v.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-slate-900 text-sm">{v.name}</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {v.status}
                </span>
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" /> {v.location}
              </div>
              <div className="text-xs text-slate-600 flex items-center justify-between pt-2 border-t border-slate-100">
                <span>{v.sportType}</span>
                <span className="inline-flex items-center gap-1 font-bold">
                  <Users className="w-3.5 h-3.5" /> {v.capacity}
                </span>
              </div>
            </div>
          ))}
          {venues.length === 0 && (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200 py-12 text-center text-xs text-slate-400">
              No venues saved yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
