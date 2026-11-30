import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Calendar, Send, Trash2 } from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import axiosClient from '../../api/axiosClient';
import { ADMIN_NAV, ADMIN_SIDEBAR_NAV } from './AdminDashboard';

const CATEGORIES = [
  'Sports Day',
  'Academic Notice',
  'Exam / Result',
  'Fee / Accounts',
  'Event / Holiday',
  'General',
];

const AUDIENCES = ['All', 'Students', 'Teachers', 'Accountants'];

const AdminNotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Sports Day');
  const [targetAudience, setTargetAudience] = useState('All');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [message, setMessage] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/notifications');
      setNotifications(res.data?.notifications || []);
    } catch (err) {
      console.error('Load notifications error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function handlePublish(e) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await axiosClient.post('/notifications', {
        title,
        category,
        targetAudience,
        eventDate,
        message,
      });
      setBanner({
        type: 'success',
        text: res.data?.message || 'Notification published.',
      });
      setTitle('');
      setMessage('');
      await loadNotifications();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to publish notification.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/notifications/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'Notification removed.' });
      await loadNotifications();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete notification.',
      });
    }
  }

  return (
    <PortalLayout
      title="Admin — Notifications & Announcements"
      navItems={ADMIN_NAV}
      sidebarItems={ADMIN_SIDEBAR_NAV}
    >
      <div className="space-y-6">
        {banner && (
          <div
            className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-medium border ${
              banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            {banner.text}
          </div>
        )}

        <form
          onSubmit={handlePublish}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <Bell size={18} className="text-blue-950" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Publish Portal Notification
              </h2>
              <p className="text-xs text-slate-500">
                Notices appear immediately in the Student, Teacher, and Accountant portals based on target audience.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notice Type</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Send To Portal</label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
              >
                {AUDIENCES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Event / Notice Date</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Annual Sports Day"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-semibold text-slate-700 mb-1">Announcement Details *</label>
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write details for students, teachers, or accountant..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-60"
            >
              <Send size={14} />
              <span>{saving ? 'Publishing...' : 'Publish Notification'}</span>
            </button>
          </div>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Published Notifications ({notifications.length})
          </h3>
          {loading ? (
            <p className="text-xs text-slate-500">Loading notifications...</p>
          ) : notifications.length === 0 ? (
            <p className="text-xs text-slate-500">No notifications published yet.</p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n._id}
                  className="rounded-lg border border-slate-200 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-blue-950 text-white text-[10px] font-bold">
                        {n.category}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                        {n.targetAudience}
                      </span>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">{n.title}</h4>
                      {n.eventDate && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                          <Calendar size={12} /> {n.eventDate}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-line">{n.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(n._id)}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 text-rose-700 px-2 py-1 text-[11px] font-semibold shrink-0"
                  >
                    <Trash2 size={11} /> Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
};

export default AdminNotificationsPage;