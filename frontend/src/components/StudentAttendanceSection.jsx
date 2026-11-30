import React, { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function StudentAttendanceSection({ token }) {
  const [summary, setSummary] = useState({ total: 0, present: 0, absent: 0, leave: 0, percentage: 0 });
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadMyAttendance() {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/attendance/student/my-records`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setSummary(data.summary || { total: 0, present: 0, absent: 0, leave: 0, percentage: 0 });
          setRecords(data.records || []);
        }
      } catch (err) {
        console.error('Error loading student attendance:', err);
      } finally {
        setLoading(false);
      }
    }
    loadMyAttendance();
  }, [token]);

  return (
    <div className="mt-6 rounded-xl bg-white p-5 shadow-sm border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800">My Attendance Record</h2>
          <p className="text-xs text-slate-500">
            Shows your attendance recorded via class sheet or barcode scan.
          </p>
        </div>
        <div className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-900">
          Attendance Rate: {summary.percentage}%
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div className="rounded-lg border p-3">
          <p className="text-xs text-slate-500">Total Days</p>
          <p className="text-xl font-bold text-slate-800">{summary.total}</p>
        </div>
        <div className="rounded-lg border p-3 bg-emerald-50/50">
          <p className="text-xs text-emerald-700">Present</p>
          <p className="text-xl font-bold text-emerald-800">{summary.present}</p>
        </div>
        <div className="rounded-lg border p-3 bg-red-50/50">
          <p className="text-xs text-red-700">Absent</p>
          <p className="text-xl font-bold text-red-800">{summary.absent}</p>
        </div>
        <div className="rounded-lg border p-3 bg-amber-50/50">
          <p className="text-xs text-amber-700">Leave</p>
          <p className="text-xl font-bold text-amber-800">{summary.leave}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b bg-slate-50 text-xs uppercase text-slate-600">
              <th className="py-2 px-3">Date</th>
              <th className="py-2 px-3">Class</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3">Source</th>
              <th className="py-2 px-3">Remarks</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <tr>
                <td colSpan="5" className="py-5 text-center text-slate-500">
                  Loading attendance...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan="5" className="py-5 text-center text-slate-500">
                  No attendance records found yet.
                </td>
              </tr>
            ) : (
              records.map((rec) => (
                <tr key={rec._id}>
                  <td className="py-2 px-3">{rec.attendanceDate}</td>
                  <td className="py-2 px-3 text-xs text-slate-600">{rec.programOrClass || '—'}</td>
                  <td className="py-2 px-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        rec.status === 'Present'
                          ? 'bg-emerald-100 text-emerald-800'
                          : rec.status === 'Leave'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-xs text-slate-500">{rec.source}</td>
                  <td className="py-2 px-3 text-xs text-slate-500">{rec.notes || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}