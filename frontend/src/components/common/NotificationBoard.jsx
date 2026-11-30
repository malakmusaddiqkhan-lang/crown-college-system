import React, { useEffect, useState } from 'react';
import { Bell, Calendar } from 'lucide-react';
import axiosClient from '../../api/axiosClient';

const NotificationBoard = ({ heading = 'College Notices & Announcements' }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await axiosClient.get('/notifications');
        if (active) setItems(res.data?.notifications || []);
      } catch (err) {
        console.error('Load notifications error:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
        <Bell size={18} className="text-blue-950" />
        <h3 className="text-sm font-bold text-slate-900">{heading}</h3>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Loading notifications...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-slate-500">No notices posted yet.</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n._id}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-950 text-white text-[10px] font-bold">
                    {n.category}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                    For: {n.targetAudience}
                  </span>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">{n.title}</h4>
                </div>
                {n.eventDate && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                    <Calendar size={12} /> {n.eventDate}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-700 whitespace-pre-line">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationBoard;