import React, { useEffect, useMemo, useState } from 'react';
import {
  FileCheck2,
  ExternalLink,
  Search,
  Send,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

export default function TeacherHomeworkReviewSection() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState({ type: '', text: '' });

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/homework-submissions');
      const list = Array.isArray(res.data?.submissions) ? res.data.submissions : [];
      setSubmissions(list);

      setDrafts((prev) => {
        const next = { ...prev };
        list.forEach((item) => {
          if (!next[item._id]) {
            const defaultTotal =
              item.academicItem?.totalMarks && Number(item.academicItem.totalMarks) > 0
                ? String(item.academicItem.totalMarks)
                : '10';
            next[item._id] = {
              marksAwarded:
                item.marksAwarded !== null && item.marksAwarded !== undefined
                  ? String(item.marksAwarded)
                  : '',
              totalMarks: defaultTotal,
              teacherFeedback: item.teacherFeedback || '',
            };
          }
        });
        return next;
      });
    } catch (err) {
      console.error('Failed to load homework submissions:', err);
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const updateDraft = (id, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || { marksAwarded: '', totalMarks: '10', teacherFeedback: '' }),
        [field]: value,
      },
    }));
  };

  const handleSaveReview = async (e, sub) => {
    e.preventDefault();
    const draft = drafts[sub._id] || {
      marksAwarded: '',
      totalMarks: '10',
      teacherFeedback: '',
    };

    setFeedbackBanner({ type: '', text: '' });
    setSavingId(sub._id);
    try {
      const res = await axiosClient.patch(`/homework-submissions/${sub._id}/review`, {
        marksAwarded: draft.marksAwarded,
        totalMarks: draft.totalMarks,
        teacherFeedback: draft.teacherFeedback,
        status: 'Reviewed',
      });

      if (res.data?.success) {
        setFeedbackBanner({
          type: 'success',
          text:
            res.data.message ||
            `Remarks saved for ${sub.studentName} and synced to Student Performance Records.`,
        });
        await fetchSubmissions();
      }
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save homework remarks.',
      });
    } finally {
      setSavingId('');
    }
  };

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((sub) => {
      if (statusFilter !== 'ALL' && sub.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        sub.studentName,
        sub.regNumber,
        sub.programOrClass,
        sub.subject,
        sub.assignmentTitle,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [submissions, statusFilter, searchQuery]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FileCheck2 size={18} className="text-blue-950" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Student Homework Submissions & Remarks
            </h3>
            <p className="text-xs text-slate-500">
              Inspect student uploads, enter marks and remarks, and sync automatically to Admin
              Student Performance Records.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchSubmissions}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <RefreshCw size={13} />
          <span>Refresh</span>
        </button>
      </div>

      {feedbackBanner.text && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedbackBanner.type === 'success' ? (
            <CheckCircle2 size={15} className="shrink-0" />
          ) : (
            <AlertCircle size={15} className="shrink-0" />
          )}
          <span>{feedbackBanner.text}</span>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs">
        <div className="sm:col-span-2 relative">
          <Search
            size={14}
            className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name, reg #, class, subject, or assignment..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            <option value="ALL">All Submissions ({submissions.length})</option>
            <option value="Submitted">
              Pending Review ({submissions.filter((s) => s.status === 'Submitted').length})
            </option>
            <option value="Reviewed">
              Reviewed ({submissions.filter((s) => s.status === 'Reviewed').length})
            </option>
          </select>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-4">Loading student homework submissions...</p>
      ) : filteredSubmissions.length === 0 ? (
        <p className="text-xs text-slate-500 py-4">
          No homework submissions match your current filter.
        </p>
      ) : (
        <div className="space-y-4">
          {filteredSubmissions.map((sub) => {
            const draft = drafts[sub._id] || {
              marksAwarded: '',
              totalMarks: '10',
              teacherFeedback: '',
            };
            const fileHref = sub.fileUrl
              ? sub.fileUrl.startsWith('http')
                ? sub.fileUrl
                : `${API_BASE_URL}${sub.fileUrl}`
              : '';

            return (
              <div
                key={sub._id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {sub.studentName}
                      </span>
                      {sub.regNumber && (
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-slate-200 text-blue-950 font-semibold">
                          {sub.regNumber}
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-slate-600">
                        {sub.programOrClass}
                        {sub.section ? ` (${sub.section})` : ''}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          sub.status === 'Reviewed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-blue-950">
                      {sub.subject} — {sub.assignmentTitle}
                    </p>
                  </div>

                  <span className="text-[11px] text-slate-500">
                    Submitted: {sub.updatedAt ? new Date(sub.updatedAt).toLocaleString() : '—'}
                  </span>
                </div>

                {/* Student Work Preview */}
                <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                  {sub.submissionText ? (
                    <p className="text-slate-700 whitespace-pre-line">{sub.submissionText}</p>
                  ) : (
                    <p className="text-slate-400 italic">No written note entered.</p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    {fileHref && (
                      <a
                        href={fileHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-blue-950 hover:bg-blue-100 font-semibold"
                      >
                        <ExternalLink size={13} />
                        <span>Open Uploaded File ({sub.fileName || 'Attachment'})</span>
                      </a>
                    )}
                    {sub.linkUrl && (
                      <a
                        href={sub.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 hover:bg-slate-200 font-semibold"
                      >
                        <ExternalLink size={13} />
                        <span>Open Submitted Link</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Teacher Marks & Remarks Form */}
                <form
                  onSubmit={(e) => handleSaveReview(e, sub)}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1"
                >
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Marks Obtained
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      required
                      value={draft.marksAwarded}
                      onChange={(e) => updateDraft(sub._id, 'marksAwarded', e.target.value)}
                      placeholder="e.g. 9"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Total Marks
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      required
                      value={draft.totalMarks}
                      onChange={(e) => updateDraft(sub._id, 'totalMarks', e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Teacher Remarks (Saved to Admin Performance Record)
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.teacherFeedback}
                      onChange={(e) =>
                        updateDraft(sub._id, 'teacherFeedback', e.target.value)
                      }
                      placeholder="Enter remarks on student's work..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={savingId === sub._id}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white font-semibold disabled:opacity-60"
                    >
                      <Send size={13} />
                      <span>{savingId === sub._id ? 'Saving...' : 'Save Review'}</span>
                    </button>
                  </div>
                </form>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}