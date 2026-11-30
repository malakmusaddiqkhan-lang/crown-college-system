import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  PlusCircle,
  Printer,
  Trash2,
  Search,
  MessageSquareShare,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import axiosClient from '../../api/axiosClient';
import { COLLEGE_INFO } from '../../constants/collegeInfo';
import { ADMIN_NAV, ADMIN_SIDEBAR_NAV } from './AdminDashboard';

const AdminPerformancePage = () => {
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  const [filterStudentId, setFilterStudentId] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  // Searchable student selector state
  const [studentSearch, setStudentSearch] = useState('');
  const [studentUserId, setStudentUserId] = useState('');

  const [category, setCategory] = useState('Homework');
  const [assessmentPart, setAssessmentPart] = useState('General');
  const [subject, setSubject] = useState('Physics');
  const [title, setTitle] = useState('');
  const [obtainedMarks, setObtainedMarks] = useState('');
  const [totalMarks, setTotalMarks] = useState(20);
  const [dateRecorded, setDateRecorded] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [remarks, setRemarks] = useState('');
  const [autoOpenWhatsApp, setAutoOpenWhatsApp] = useState(true);
  const [saving, setSaving] = useState(false);

  const [whatsappShare, setWhatsappShare] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterStudentId) params.studentUserId = filterStudentId;
      if (filterCategory) params.category = filterCategory;

      const res = await axiosClient.get('/performance', { params });
      const stList = res.data?.students || [];
      const recList = res.data?.records || [];
      setStudents(stList);
      setRecords(recList);

      if (filterStudentId && res.data?.whatsappShare) {
        setWhatsappShare(res.data.whatsappShare);
      }

      if (stList.length > 0) {
        setStudentUserId((prev) => {
          const exists = stList.some(
            (s) => String(s.studentUserId || s.studentProfileId) === String(prev)
          );
          return exists ? prev : String(stList[0].studentUserId || stList[0].studentProfileId);
        });
      } else {
        setStudentUserId('');
      }
    } catch (err) {
      console.error('Load performance error:', err);
      setBanner({
        type: 'error',
        text:
          err.response?.data?.message ||
          'Could not load students from /api/performance. Make sure the backend route is added and server restarted.',
      });
    } finally {
      setLoading(false);
    }
  }, [filterStudentId, filterCategory]);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) =>
      [st.fullName, st.regNumber, st.programOrClass, st.wing]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [students, studentSearch]);

  useEffect(() => {
    if (filteredStudents.length === 0) return;
    const stillVisible = filteredStudents.some(
      (s) => String(s.studentUserId || s.studentProfileId) === String(studentUserId)
    );
    if (!stillVisible) {
      setStudentUserId(
        String(filteredStudents[0].studentUserId || filteredStudents[0].studentProfileId)
      );
    }
  }, [filteredStudents, studentUserId]);

  const selectedFilterStudent = useMemo(
    () =>
      students.find(
        (s) => String(s.studentUserId || s.studentProfileId) === String(filterStudentId)
      ) || null,
    [students, filterStudentId]
  );

  const stats = useMemo(() => {
    if (records.length === 0) {
      return { count: 0, avgPct: 0, hwCount: 0, asgCount: 0, testCount: 0 };
    }
    const sumPct = records.reduce((acc, r) => acc + (Number(r.percentage) || 0), 0);
    return {
      count: records.length,
      avgPct: Number((sumPct / records.length).toFixed(1)),
      hwCount: records.filter((r) => r.category === 'Homework').length,
      asgCount: records.filter((r) => r.category === 'Assignment').length,
      testCount: records.filter((r) => r.category === 'Test').length,
    };
  }, [records]);

  async function handleAddRecord(e) {
    e.preventDefault();
    if (!studentUserId) {
      setBanner({ type: 'error', text: 'Please select a student first.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    setCopied(false);

    try {
      const res = await axiosClient.post('/performance', {
        studentUserId,
        category,
        assessmentPart,
        subject,
        title,
        obtainedMarks,
        totalMarks,
        dateRecorded,
        remarks,
      });

      const sharePayload = res.data?.whatsappShare || null;
      setWhatsappShare(sharePayload);
      setBanner({
        type: 'success',
        text: res.data?.message || 'Performance record saved and guardian WhatsApp report ready.',
      });

      setTitle('');
      setObtainedMarks('');
      setRemarks('');
      await loadPerformance();

      if (sharePayload?.whatsappUrl && autoOpenWhatsApp) {
        window.open(sharePayload.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save performance record.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/performance/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'Record deleted.' });
      await loadPerformance();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete record.',
      });
    }
  }

  async function handleCopyMessage(text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <PortalLayout
      title="Admin — Student Performance Review"
      navItems={ADMIN_NAV}
      sidebarItems={ADMIN_SIDEBAR_NAV}
    >
      <div className="space-y-6">
        {banner && (
          <div
            className={`no-print rounded-xl px-4 py-3 text-xs sm:text-sm font-medium border ${
              banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            {banner.text}
          </div>
        )}

        <form
          onSubmit={handleAddRecord}
          className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <PlusCircle size={18} className="text-blue-950" />
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Record Student Performance (Homework, Assignment, Test)
                </h2>
                <p className="text-xs text-slate-500">
                  Saved entries appear here and are sent to the guardian&apos;s WhatsApp.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer mr-1">
                <input
                  type="checkbox"
                  checked={autoOpenWhatsApp}
                  onChange={(e) => setAutoOpenWhatsApp(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Auto-open WhatsApp</span>
              </label>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold"
              >
                <Printer size={15} />
                <span>Print Review</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Type to Search + Select Student Dropdown */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student *</label>
              <div className="relative mb-1.5">
                <Search
                  size={13}
                  className="text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Type name or reg # to search..."
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 focus:bg-white"
                />
              </div>
              <select
                required
                value={studentUserId}
                onChange={(e) => setStudentUserId(e.target.value)}
                disabled={loading || filteredStudents.length === 0}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm bg-white"
              >
                {loading ? (
                  <option value="">Loading students...</option>
                ) : filteredStudents.length === 0 ? (
                  <option value="">No students found</option>
                ) : (
                  filteredStudents.map((st) => {
                    const val = String(st.studentUserId || st.studentProfileId);
                    return (
                      <option key={val} value={val}>
                        {st.regNumber || 'No Reg#'} — {st.fullName} (
                        {st.programOrClass || st.wing || 'Student'})
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
              >
                <option value="Homework">Homework</option>
                <option value="Assignment">Assignment</option>
                <option value="Test">Test</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Part</label>
              <select
                value={assessmentPart}
                onChange={(e) => setAssessmentPart(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
              >
                <option value="General">General</option>
                <option value="Objective">Objective</option>
                <option value="Subjective">Subjective</option>
                <option value="Practical">Practical</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Topic / Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 3 Numericals Homework / Monthly Test"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Obtained Marks *
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                required
                value={obtainedMarks}
                onChange={(e) => setObtainedMarks(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Total Marks *</label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                required
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={dateRecorded}
                onChange={(e) => setDateRecorded(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional teacher/admin note"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || !studentUserId}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-60"
              >
                <MessageSquareShare size={15} />
                <span>{saving ? 'Saving...' : 'Save & Send to Guardian WhatsApp'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Guardian WhatsApp Performance Report Card */}
        {whatsappShare && (
          <div className="no-print bg-white rounded-xl border-2 border-emerald-700 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-emerald-950">
                  Guardian WhatsApp Performance Report — {whatsappShare.guardianName}
                </h3>
                <p className="text-xs text-slate-600">
                  Guardian Phone:{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {whatsappShare.guardianPhone || 'Not Set'}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {whatsappShare.whatsappUrl && (
                  <a
                    href={whatsappShare.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold"
                  >
                    <MessageSquareShare size={14} />
                    <span>Open Guardian WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyMessage(whatsappShare.whatsappMessage)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  {copied ? (
                    <CheckCircle2 size={14} className="text-emerald-700" />
                  ) : (
                    <Copy size={14} />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Report'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed">
                {whatsappShare.whatsappMessage}
              </pre>
            </div>
          </div>
        )}

        <div className="no-print bg-white rounded-xl border border-slate-200 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardList size={18} className="text-blue-950" />
              <span className="text-xs sm:text-sm font-bold text-slate-900">
                Filter Student Performance Review
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={filterStudentId}
                onChange={(e) => setFilterStudentId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              >
                <option value="">All Enrolled Students</option>
                {students.map((st) => {
                  const val = String(st.studentUserId || st.studentProfileId);
                  return (
                    <option key={val} value={val}>
                      {st.regNumber || 'No Reg#'} — {st.fullName}
                    </option>
                  );
                })}
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              >
                <option value="">All Categories</option>
                <option value="Homework">Homework</option>
                <option value="Assignment">Assignment</option>
                <option value="Test">Test</option>
              </select>

              {filterStudentId && whatsappShare?.whatsappUrl && (
                <a
                  href={whatsappShare.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-semibold"
                >
                  <MessageSquareShare size={13} />
                  <span>Send Student Report to WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Total Entries</p>
              <p className="text-lg font-extrabold text-blue-950">{stats.count}</p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Average %</p>
              <p className="text-lg font-extrabold text-emerald-700">{stats.avgPct}%</p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Homework</p>
              <p className="text-lg font-extrabold text-slate-900">{stats.hwCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Assignments</p>
              <p className="text-lg font-extrabold text-slate-900">{stats.asgCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
              <p className="text-[11px] text-slate-500">Tests / OMR</p>
              <p className="text-lg font-extrabold text-slate-900">{stats.testCount}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="border-b border-slate-200 pb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {selectedFilterStudent
                  ? `Performance Review — ${selectedFilterStudent.fullName} (${selectedFilterStudent.regNumber || '—'})`
                  : `All Student Performance Records (${records.length})`}
              </h3>
              <p className="text-[11px] text-slate-500">
                {COLLEGE_INFO.name} • {COLLEGE_INFO.address}
              </p>
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Loading performance records...</p>
          ) : records.length === 0 ? (
            <p className="text-xs text-slate-500">
              No homework, assignment, or test records found for the current filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b text-slate-700">
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Student</th>
                    <th className="py-2 px-2.5">Category</th>
                    <th className="py-2 px-2.5">Subject</th>
                    <th className="py-2 px-2.5">Title</th>
                    <th className="py-2 px-2.5">Marks</th>
                    <th className="py-2 px-2.5">% / Grade</th>
                    <th className="py-2 px-2.5 no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {records.map((rec) => (
                    <tr key={rec._id}>
                      <td className="py-2 px-2.5 whitespace-nowrap">{rec.dateRecorded}</td>
                      <td className="py-2 px-2.5">
                        <p className="font-semibold text-slate-900">{rec.studentName}</p>
                        <p className="text-[11px] text-slate-500">
                          {rec.regNumber || '—'} • {rec.programOrClass || '—'}
                        </p>
                      </td>
                      <td className="py-2 px-2.5 font-semibold">
                        {rec.category}{' '}
                        <span className="text-[11px] text-slate-500">
                          ({rec.assessmentPart})
                        </span>
                      </td>
                      <td className="py-2 px-2.5 font-medium">{rec.subject}</td>
                      <td className="py-2 px-2.5">
                        <p className="font-medium text-slate-900">{rec.title}</p>
                        {rec.remarks && (
                          <p className="text-[11px] text-slate-500">{rec.remarks}</p>
                        )}
                      </td>
                      <td className="py-2 px-2.5 font-bold text-blue-950">
                        {rec.obtainedMarks}/{rec.totalMarks}
                      </td>
                      <td className="py-2 px-2.5 font-bold">
                        {rec.percentage}% ({rec.grade})
                      </td>
                      <td className="py-2 px-2.5 no-print">
                        {rec.isOmrReadonly ? (
                          <span className="text-[11px] text-slate-400">OMR Sync</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDelete(rec._id)}
                            className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 text-rose-700 px-2 py-1 text-[11px] font-semibold"
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
};

export default AdminPerformancePage;