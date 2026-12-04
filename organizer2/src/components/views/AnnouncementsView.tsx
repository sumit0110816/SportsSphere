import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Megaphone,
  Send,
  Users,
  Clock,
  Eye,
  Trash2,
  Edit3,
  Paperclip,
  Calendar,
  CheckCircle2,
  FileText,
  X,
} from 'lucide-react';
import { SportEvent } from '../../types';
import { auth } from '../../firebase/config';
import {
  subscribeToOrganizerAnnouncements,
  createOrganizerAnnouncement,
  updateOrganizerAnnouncement,
  deleteOrganizerAnnouncement,
  type AnnouncementRecord,
} from '../../services/organizerFirestoreService';
import { uploadMediaToCloudinary } from '../../utils/cloudinary';

interface AnnouncementsViewProps {
  events: SportEvent[];
  initialEventId?: string;
  organizerName?: string;
  showToast: (msg: string) => void;
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  events,
  initialEventId = '',
  organizerName = 'Tournament Director',
  showToast,
}) => {
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'scheduled' | 'draft'>('all');

  // Form state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetAudience, setTargetAudience] = useState<'event_participants' | 'specific_event' | 'all_my_events'>(
    'event_participants'
  );
  const [selectedEventId, setSelectedEventId] = useState(initialEventId || events[0]?.id || '');
  const [publishMode, setPublishMode] = useState<'now' | 'scheduled' | 'draft'>('now');
  const [scheduledFor, setScheduledFor] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);

  // Edit modal state
  const [editingAnn, setEditingAnn] = useState<AnnouncementRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialEventId) {
      setSelectedEventId(initialEventId);
      setTargetAudience('event_participants');
    } else if (!selectedEventId && events[0]?.id) {
      setSelectedEventId(events[0].id);
    }
  }, [initialEventId, events, selectedEventId]);

  useEffect(() => {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) {
      setAnnouncements([]);
      return;
    }
    return subscribeToOrganizerAnnouncements(uid, setAnnouncements);
  }, [auth?.currentUser?.uid]);

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  const filteredAnnouncements = useMemo(() => {
    if (statusFilter === 'all') return announcements;
    return announcements.filter((a) => a.status === statusFilter);
  }, [announcements, statusFilter]);

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAttachment(true);
    const res = await uploadMediaToCloudinary(file, { folder: 'sportsync/announcements' });
    setUploadingAttachment(false);
    if (res.success && res.secureUrl) {
      setAttachmentUrl(res.secureUrl);
      showToast('Attachment uploaded.');
    } else {
      showToast(res.error || 'Attachment upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showToast('Announcement title and message are required.');
      return;
    }
    if (targetAudience !== 'all_my_events' && !selectedEventId) {
      showToast('Please select a target event.');
      return;
    }
    if (publishMode === 'scheduled' && !scheduledFor) {
      showToast('Please pick a schedule date & time.');
      return;
    }

    setSending(true);
    const res = await createOrganizerAnnouncement(
      {
        eventId: selectedEventId,
        eventTitle: selectedEvent?.title || 'Event Broadcast',
        title,
        message,
        targetAudience,
        attachmentUrl,
        publishMode,
        scheduledFor,
      },
      events,
      organizerName
    );
    setSending(false);

    if (res.success) {
      showToast(
        publishMode === 'now'
          ? `Published & notified ${res.recipientCount ?? 0} registered athlete(s)!`
          : `Announcement saved as ${publishMode}.`
      );
      setTitle('');
      setMessage('');
      setAttachmentUrl('');
      setShowPreview(false);
    } else {
      showToast(res.error || 'Could not publish announcement.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnn) return;
    const res = await updateOrganizerAnnouncement(editingAnn.id, {
      title: editTitle,
      message: editMessage,
    });
    if (res.success) {
      showToast('Announcement updated.');
      setEditingAnn(null);
    } else {
      showToast(res.error || 'Update failed.');
    }
  };

  const handleDelete = async (id: string) => {
    const res = await deleteOrganizerAnnouncement(id);
    if (res.success) {
      showToast('Announcement deleted.');
    } else {
      showToast(res.error || 'Delete failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Announcements & Athlete Notifications
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Broadcast event-scoped updates, schedule changes, or results directly to registered athletes in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Composer */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4 self-start"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                <Megaphone className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-slate-800 text-sm">Create Announcement</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {showPreview ? 'Edit' : 'Preview'}
            </button>
          </div>

          {showPreview ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="text-[10px] font-bold uppercase text-blue-600">
                {targetAudience === 'all_my_events'
                  ? 'All My Events'
                  : selectedEvent?.title || 'Selected Event'}
              </div>
              <div className="font-extrabold text-slate-900 text-sm">
                {title || 'Announcement Title Preview'}
              </div>
              <p className="text-xs text-slate-600 whitespace-pre-wrap">
                {message || 'Your announcement message will appear here for athletes.'}
              </p>
              {attachmentUrl && (
                <a
                  href={attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-blue-600 underline inline-block"
                >
                  View Attached Media
                </a>
              )}
            </div>
          ) : (
            <>
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                  Target Audience
                </label>
                <select
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value as any)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden font-semibold text-slate-700"
                >
                  <option value="event_participants">All Participants Registered for Selected Event</option>
                  <option value="specific_event">Specific Event Update</option>
                  <option value="all_my_events">All My Events (Organizer-wide)</option>
                </select>
              </div>

              {targetAudience !== 'all_my_events' && (
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                    Select Event *
                  </label>
                  <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden font-semibold text-slate-700"
                  >
                    {events.length === 0 ? (
                      <option value="">No events available</option>
                    ) : (
                      events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title} ({ev.sport})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                  Announcement Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Venue Reporting Time & Kit Check Update"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                  Message *
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write clear reporting times, match schedule updates, or instructions..."
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3.5 outline-hidden resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                    Publish Option
                  </label>
                  <select
                    value={publishMode}
                    onChange={(e) => setPublishMode(e.target.value as any)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden font-semibold"
                  >
                    <option value="now">Publish Now</option>
                    <option value="scheduled">Schedule</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                </div>
                {publishMode === 'scheduled' && (
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                      Schedule Date
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduledFor}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 outline-hidden"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,video/mp4,video/webm"
                  onChange={handleAttachmentUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingAttachment}
                  onClick={() => fileRef.current?.click()}
                  className="text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  {uploadingAttachment ? 'Uploading...' : attachmentUrl ? 'Attachment Added ✓' : 'Attach Media'}
                </button>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={sending || uploadingAttachment}
            className="btn-shine btn-interactive w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {sending
              ? 'Processing...'
              : publishMode === 'now'
              ? 'Publish & Notify Athletes'
              : publishMode === 'scheduled'
              ? 'Schedule Announcement'
              : 'Save Draft'}
          </button>
        </form>

        {/* Right: History */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-slate-800 text-sm">Announcement History</h2>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              {(['all', 'published', 'scheduled', 'draft'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-white text-blue-700 shadow-sm font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-900 text-xs">{ann.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          ann.status === 'published'
                            ? 'bg-emerald-100 text-emerald-700'
                            : ann.status === 'scheduled'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {ann.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-blue-600 font-semibold mt-0.5 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3" /> {ann.eventTitle}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingAnn(ann);
                        setEditTitle(ann.title);
                        setEditMessage(ann.message);
                      }}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-500 hover:text-blue-600 cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(ann.id)}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-500 hover:text-rose-600 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{ann.message}</p>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3" /> {ann.recipientCount} recipient(s) notified
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {ann.scheduledFor || ann.createdAt}
                  </span>
                </div>
              </div>
            ))}

            {filteredAnnouncements.length === 0 && (
              <div className="text-center py-12 text-slate-400 text-xs">
                <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                No announcements found in this category.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Announcement Modal */}
      {editingAnn && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setEditingAnn(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-sm">Edit Announcement</h3>
              <button type="button" onClick={() => setEditingAnn(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-hidden"
            />
            <textarea
              rows={4}
              required
              value={editMessage}
              onChange={(e) => setEditMessage(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3.5 outline-hidden"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingAnn(null)}
                className="flex-1 py-2 text-xs font-bold bg-slate-100 text-slate-700 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 text-xs font-bold bg-blue-600 text-white rounded-xl cursor-pointer inline-flex items-center justify-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
