import React, { useEffect, useMemo, useState } from 'react';
import {
  User,
  BookOpen,
  ClipboardList,
  CalendarDays,
  FileSpreadsheet,
  Award,
  FileText,
  Bell,
  DollarSign,
  IdCard,
  Printer,
  Search,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Upload,
  ExternalLink,
  X,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import BarcodeCardModal from './BarcodeCardModal';
import { COLLEGE_INFO } from '../constants/collegeInfo';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

export default function StudentPortalModules({ activeTab = 'profile' }) {
  const [profile, setProfile] = useState(null);
  const [items, setItems] = useState([]);
  const [dmcRecords, setDmcRecords] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dmcLoading, setDmcLoading] = useState(false);
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [cardPerson, setCardPerson] = useState(null);

  // DMC filter & selection state
  const [selectedTerm, setSelectedTerm] = useState('ALL');
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [activeDmcId, setActiveDmcId] = useState('');

  // Leave form & feedback state
  const [leaveType, setLeaveType] = useState('Sick Leave');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveMsg, setLeaveMsg] = useState({ type: '', text: '' });

  // Homework upload drawer/panel state
  const [activeHomeworkId, setActiveHomeworkId] = useState('');
  const [submissionText, setSubmissionText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [submittingHomework, setSubmittingHomework] = useState(false);
  const [homeworkMsg, setHomeworkMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    let mounted = true;
    async function loadData() {
      setLoading(true);
      try {
        const [profRes, acadRes] = await Promise.allSettled([
          axiosClient.get('/academics/student/me'),
          axiosClient.get('/academics'),
        ]);

        if (!mounted) return;
        if (profRes.status === 'fulfilled') {
          setProfile(profRes.value?.data?.profile || null);
        }
        if (acadRes.status === 'fulfilled') {
          setItems(acadRes.value?.data?.items || []);
        }
      } catch (err) {
        console.error('Failed to load student portal modules:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      mounted = false;
    };
  }, []);

  const regCode = profile?.officeUse?.regNumber || profile?.regNumber || '';

  useEffect(() => {
    if (activeTab !== 'dmc') return;
    let mounted = true;
    async function loadDmc() {
      setDmcLoading(true);
      try {
        const params = {};
        if (regCode) params.regNumber = regCode;
        if (profile?.studentName) params.studentName = profile.studentName;

        const res = await axiosClient.get('/dmc', { params });
        if (!mounted) return;

        const raw =
          res.data?.dmcs ||
          res.data?.records ||
          res.data?.items ||
          res.data?.data ||
          [];
        const list = Array.isArray(raw) ? raw : [];
        setDmcRecords(list);
        if (list.length > 0) {
          setActiveDmcId(list[0]._id || list[0].id || '0');
        }
      } catch (err) {
        console.error('Failed to load DMC records:', err);
        if (mounted) setDmcRecords([]);
      } finally {
        if (mounted) setDmcLoading(false);
      }
    }
    loadDmc();
    return () => {
      mounted = false;
    };
  }, [activeTab, regCode, profile?.studentName]);

  const fetchLeaves = async () => {
    setLeavesLoading(true);
    try {
      const res = await axiosClient.get('/leaves');
      setLeaves(Array.isArray(res.data?.leaves) ? res.data.leaves : []);
    } catch (err) {
      console.error('Failed to load leave applications:', err);
      setLeaves([]);
    } finally {
      setLeavesLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'leave') return;
    fetchLeaves();
  }, [activeTab]);

  const fetchSubmissions = async () => {
    setSubmissionsLoading(true);
    try {
      const res = await axiosClient.get('/homework-submissions');
      setSubmissions(
        Array.isArray(res.data?.submissions) ? res.data.submissions : []
      );
    } catch (err) {
      console.error('Failed to load homework submissions:', err);
      setSubmissions([]);
    } finally {
      setSubmissionsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'homework') return;
    fetchSubmissions();
  }, [activeTab]);

  const submissionsByItemId = useMemo(() => {
    const map = {};
    submissions.forEach((sub) => {
      const key = String(sub.academicItem);
      map[key] = sub;
    });
    return map;
  }, [submissions]);

  const openHomeworkForm = (assignment) => {
    const existing = submissionsByItemId[String(assignment._id)];
    setActiveHomeworkId(assignment._id);
    setSubmissionText(existing?.submissionText || '');
    setLinkUrl(existing?.linkUrl || '');
    setFileDataUrl('');
    setFileName('');
    setHomeworkMsg({ type: '', text: '' });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFileDataUrl('');
      setFileName('');
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      setHomeworkMsg({
        type: 'error',
        text: 'File size must be 4.5 MB or smaller.',
      });
      e.target.value = '';
      return;
    }

    setHomeworkMsg({ type: '', text: '' });
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setFileDataUrl(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitHomework = async (e, assignmentId) => {
    e.preventDefault();
    setHomeworkMsg({ type: '', text: '' });
    setSubmittingHomework(true);
    try {
      const res = await axiosClient.post('/homework-submissions', {
        academicItemId: assignmentId,
        submissionText,
        linkUrl,
        fileDataUrl,
        fileName,
      });
      if (res.data?.success) {
        setHomeworkMsg({
          type: 'success',
          text: res.data.message || 'Homework submitted successfully.',
        });
        setFileDataUrl('');
        setFileName('');
        setActiveHomeworkId('');
        await fetchSubmissions();
      }
    } catch (err) {
      setHomeworkMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to submit homework.',
      });
    } finally {
      setSubmittingHomework(false);
    }
  };

  const handleCreateLeave = async (e) => {
    e.preventDefault();
    setLeaveMsg({ type: '', text: '' });
    setSubmittingLeave(true);
    try {
      const res = await axiosClient.post('/leaves', {
        leaveType,
        fromDate,
        toDate,
        reason,
      });
      if (res.data?.success) {
        setLeaveType('Sick Leave');
        setFromDate('');
        setToDate('');
        setReason('');
        setLeaveMsg({
          type: 'success',
          text: res.data.message || 'Leave application submitted.',
        });
        await fetchLeaves();
      }
    } catch (err) {
      setLeaveMsg({
        type: 'error',
        text: err.response?.data?.message || 'Could not submit leave application.',
      });
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleWithdrawLeave = async (id) => {
    setLeaveMsg({ type: '', text: '' });
    try {
      const res = await axiosClient.delete(`/leaves/${id}`);
      if (res.data?.success) {
        setLeaves((prev) => prev.filter((item) => item._id !== id));
        setLeaveMsg({
          type: 'success',
          text: res.data.message || 'Pending leave application withdrawn.',
        });
      }
    } catch (err) {
      setLeaveMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to withdraw leave request.',
      });
    }
  };

  const termOptions = useMemo(() => {
    const terms = new Set();
    dmcRecords.forEach((rec) => {
      const term = rec.examTerm || rec.term || rec.examName || rec.title;
      if (term) terms.add(term);
    });
    return ['ALL', ...Array.from(terms)];
  }, [dmcRecords]);

  const batchOptions = useMemo(() => {
    const batches = new Set();
    if (profile?.sessionBatch) batches.add(profile.sessionBatch);
    dmcRecords.forEach((rec) => {
      const batch = rec.sessionBatch || rec.batch || rec.session;
      if (batch) batches.add(batch);
    });
    return ['ALL', ...Array.from(batches)];
  }, [dmcRecords, profile?.sessionBatch]);

  const filteredDmcs = useMemo(() => {
    return dmcRecords.filter((rec, idx) => {
      const term = rec.examTerm || rec.term || rec.examName || rec.title || '';
      const batch = rec.sessionBatch || rec.batch || rec.session || profile?.sessionBatch || '';
      const matchTerm = selectedTerm === 'ALL' || term === selectedTerm;
      const matchBatch = selectedBatch === 'ALL' || batch === selectedBatch;
      rec.__key = rec._id || rec.id || String(idx);
      return matchTerm && matchBatch;
    });
  }, [dmcRecords, selectedTerm, selectedBatch, profile?.sessionBatch]);

  const currentDmc =
    filteredDmcs.find((d) => d.__key === activeDmcId) || filteredDmcs[0] || null;

  const normalizeSubjects = (dmc) => {
    if (!dmc) return [];
    const list = Array.isArray(dmc.subjects)
      ? dmc.subjects
      : Array.isArray(dmc.marks)
      ? dmc.marks
      : [];
    return list.map((sub, i) => {
      const obtained = Number(sub.obtainedMarks ?? sub.marksObtained ?? sub.obtained ?? 0);
      const total = Number(sub.totalMarks ?? sub.maxMarks ?? sub.total ?? 100);
      const pct = total > 0 ? ((obtained / total) * 100).toFixed(1) : '0.0';
      const grade =
        sub.grade ||
        (Number(pct) >= 80
          ? 'A+'
          : Number(pct) >= 70
          ? 'A'
          : Number(pct) >= 60
          ? 'B'
          : Number(pct) >= 50
          ? 'C'
          : 'F');
      return {
        id: sub._id || sub.id || `${i}`,
        name: sub.subjectName || sub.subject || sub.name || `Subject ${i + 1}`,
        obtained: Number.isNaN(obtained) ? 0 : obtained,
        total: Number.isNaN(total) ? 100 : total,
        grade,
      };
    });
  };

  if (activeTab === 'profile') {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <User size={18} className="text-blue-950" />
            <h3 className="text-base font-bold text-slate-900">Student Profile</h3>
          </div>
          {regCode && (
            <button
              type="button"
              onClick={() =>
                setCardPerson({
                  fullName: profile?.studentName || 'Student',
                  role: 'student',
                  subtitle: `${profile?.programOrClass || ''} ${
                    profile?.section ? `(${profile.section})` : ''
                  }`.trim(),
                  code: regCode,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold"
            >
              <IdCard size={15} />
              <span>View Barcode ID Card</span>
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-3">Loading student profile...</p>
        ) : !profile ? (
          <p className="text-xs text-slate-500 py-3">
            Student profile details are not linked yet. Contact Admin if needed.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Full Name</p>
              <p className="font-bold text-slate-900 mt-0.5">{profile.studentName}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Father Name</p>
              <p className="font-bold text-slate-900 mt-0.5">{profile.fatherName || '—'}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Registration # (Barcode ID)</p>
              <p className="font-mono font-bold text-blue-950 mt-0.5">{regCode || '—'}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Academic Wing</p>
              <p className="font-bold text-slate-900 mt-0.5">{profile.wing || '—'}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Class / Program & Section</p>
              <p className="font-bold text-slate-900 mt-0.5">
                {profile.programOrClass || '—'}
                {profile.section ? ` — Section ${profile.section}` : ''}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Session / Batch</p>
              <p className="font-bold text-slate-900 mt-0.5">{profile.sessionBatch || '—'}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Contact Number</p>
              <p className="font-semibold text-slate-800 mt-0.5">{profile.contactNumber || '—'}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 sm:col-span-2">
              <p className="text-slate-500">Address</p>
              <p className="font-semibold text-slate-800 mt-0.5">{profile.address || '—'}</p>
            </div>
          </div>
        )}

        <BarcodeCardModal person={cardPerson} onClose={() => setCardPerson(null)} />
      </div>
    );
  }

  if (activeTab === 'diary') {
    const filtered = items.filter((it) => it.category === 'diary');

    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen size={18} className="text-blue-950" />
            <h3 className="text-base font-bold text-slate-900">My Diary</h3>
          </div>
          {profile?.programOrClass && (
            <span className="text-xs font-semibold text-slate-600">
              Class: {profile.programOrClass}
            </span>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-3">Loading diary entries...</p>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            No diary entries posted for your class yet.
          </p>
        ) : (
          <div className="space-y-3">
            {filtered.map((entry) => (
              <div
                key={entry._id}
                className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-blue-950">{entry.subject}</span>
                  <span className="text-[11px] text-slate-500">
                    {entry.targetDate
                      ? `Date: ${entry.targetDate}`
                      : entry.createdAt
                      ? new Date(entry.createdAt).toLocaleDateString()
                      : ''}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-900">{entry.title}</p>
                {entry.description && (
                  <p className="text-xs text-slate-600 whitespace-pre-line">{entry.description}</p>
                )}
                {entry.createdByName && (
                  <p className="text-[11px] text-slate-400">Posted by {entry.createdByName}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'homework') {
    const assignments = items.filter((it) => it.category === 'homework');

    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ClipboardList size={18} className="text-blue-950" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Home Work & Assignments</h3>
              <p className="text-xs text-slate-500">
                Upload files, share links, or write responses for teacher-assigned homework.
              </p>
            </div>
          </div>
          {profile?.programOrClass && (
            <span className="text-xs font-semibold text-slate-600">
              Class: {profile.programOrClass}
            </span>
          )}
        </div>

        {homeworkMsg.text && (
          <div
            className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
              homeworkMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {homeworkMsg.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0" />
            ) : (
              <AlertCircle size={15} className="shrink-0" />
            )}
            <span>{homeworkMsg.text}</span>
          </div>
        )}

        {loading || submissionsLoading ? (
          <p className="text-xs text-slate-500 py-3">Loading homework assignments...</p>
        ) : assignments.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            No homework assignments posted for your class yet.
          </p>
        ) : (
          <div className="space-y-3">
            {assignments.map((entry) => {
              const sub = submissionsByItemId[String(entry._id)];
              const isFormOpen = activeHomeworkId === entry._id;
              const fileHref = sub?.fileUrl
                ? sub.fileUrl.startsWith('http')
                  ? sub.fileUrl
                  : `${API_BASE_URL}${sub.fileUrl}`
                : '';

              return (
                <div
                  key={entry._id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-blue-950">{entry.subject}</span>
                        {sub ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              sub.status === 'Reviewed'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {sub.status}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Not Submitted
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900">{entry.title}</p>
                    </div>

                    <div className="text-right text-[11px] text-slate-500">
                      {entry.targetDate ? `Due: ${entry.targetDate}` : ''}
                      {entry.createdByName ? (
                        <div className="text-[11px] text-slate-400">
                          By {entry.createdByName}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {entry.description && (
                    <p className="text-xs text-slate-600 whitespace-pre-line">
                      {entry.description}
                    </p>
                  )}

                  {sub && (
                    <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">Your Submission</span>
                        <span className="text-[11px] text-slate-400">
                          {sub.updatedAt
                            ? `Updated ${new Date(sub.updatedAt).toLocaleString()}`
                            : ''}
                        </span>
                      </div>
                      {sub.submissionText && (
                        <p className="text-slate-700 whitespace-pre-line">
                          {sub.submissionText}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 pt-0.5">
                        {fileHref && (
                          <a
                            href={fileHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-950 hover:underline font-semibold"
                          >
                            <ExternalLink size={13} />
                            <span>{sub.fileName || 'Attached File'}</span>
                          </a>
                        )}
                        {sub.linkUrl && (
                          <a
                            href={sub.linkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-950 hover:underline font-semibold"
                          >
                            <ExternalLink size={13} />
                            <span>Submission Link</span>
                          </a>
                        )}
                      </div>
                      {(sub.teacherFeedback || sub.marksAwarded !== null) && (
                        <div className="pt-1 border-t border-slate-100 text-[11px] text-slate-600">
                          {sub.marksAwarded !== null && (
                            <span className="font-bold text-emerald-700 mr-3">
                              Marks: {sub.marksAwarded}
                            </span>
                          )}
                          {sub.teacherFeedback && (
                            <span>
                              <strong className="text-slate-800">Feedback:</strong>{' '}
                              {sub.teacherFeedback}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        isFormOpen ? setActiveHomeworkId('') : openHomeworkForm(entry)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold"
                    >
                      {isFormOpen ? <X size={14} /> : <Upload size={14} />}
                      <span>
                        {isFormOpen
                          ? 'Close Upload Form'
                          : sub
                          ? 'Update Submission'
                          : 'Upload / Submit Work'}
                      </span>
                    </button>
                  </div>

                  {isFormOpen && (
                    <form
                      onSubmit={(e) => handleSubmitHomework(e, entry._id)}
                      className="p-3.5 rounded-lg bg-white border border-slate-300 space-y-3 text-xs"
                    >
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Attach File (PDF, Image, Document — max 4.5 MB)
                        </label>
                        <input
                          type="file"
                          onChange={handleFileChange}
                          className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-blue-950 hover:file:bg-slate-200"
                        />
                        {fileName && (
                          <p className="text-[11px] text-emerald-700 mt-1">
                            Selected: {fileName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Optional Link (Google Drive, Docs, etc.)
                        </label>
                        <input
                          type="url"
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Notes / Written Answer
                        </label>
                        <textarea
                          rows={3}
                          value={submissionText}
                          onChange={(e) => setSubmissionText(e.target.value)}
                          placeholder="Write your notes or answer here..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveHomeworkId('')}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submittingHomework}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white font-semibold disabled:opacity-60"
                        >
                          <Send size={13} />
                          <span>
                            {submittingHomework ? 'Uploading...' : 'Submit Homework'}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'schedule' || activeTab === 'tests') {
    const isTests = activeTab === 'tests';
    const filtered = items.filter((it) =>
      isTests ? it.category === 'test_schedule' : it.category === 'class_schedule'
    );
    const Icon = isTests ? FileSpreadsheet : CalendarDays;

    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Icon size={18} className="text-blue-950" />
            <h3 className="text-base font-bold text-slate-900">
              {isTests ? 'Tests Schedule' : 'Class Schedule'}
            </h3>
          </div>
          {profile?.programOrClass && (
            <span className="text-xs font-semibold text-slate-600">
              Class: {profile.programOrClass}
            </span>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-3">Loading schedule...</p>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            No {isTests ? 'test schedule' : 'class schedule'} published for your class yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-[11px] uppercase text-slate-600">
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">{isTests ? 'Test Date' : 'Day'}</th>
                  <th className="py-2 px-3">{isTests ? 'Total Marks' : 'Time Slot'}</th>
                  <th className="py-2 px-3">Topic / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{row.subject}</td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {isTests
                        ? row.targetDate || row.scheduleDay || '—'
                        : row.scheduleDay || row.targetDate || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {isTests
                        ? row.totalMarks
                          ? `${row.totalMarks} Marks`
                          : row.scheduleTime || '—'
                        : row.scheduleTime || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <span className="font-medium text-slate-800">{row.title}</span>
                      {row.description ? ` — ${row.description}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'dmc') {
    const subjects = normalizeSubjects(currentDmc);
    const totalObtained = subjects.reduce((sum, s) => sum + s.obtained, 0);
    const totalMax = subjects.reduce((sum, s) => sum + s.total, 0);
    const percentage = totalMax > 0 ? ((totalObtained / totalMax) * 100).toFixed(2) : '0.00';

    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-blue-950" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Progress Report / Exam Section (DMC)
              </h3>
              <p className="text-xs text-slate-500">
                Select exam term and batch to inspect and print your Detailed Marks Certificate.
              </p>
            </div>
          </div>

          {currentDmc && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold"
            >
              <Printer size={15} />
              <span>Print DMC</span>
            </button>
          )}
        </div>

        {/* Exam Term & Batch Filters */}
        <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Exam Term</label>
            <select
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
            >
              {termOptions.map((term) => (
                <option key={term} value={term}>
                  {term === 'ALL' ? 'All Exam Terms' : term}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Batch / Session</label>
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
            >
              {batchOptions.map((batch) => (
                <option key={batch} value={batch}>
                  {batch === 'ALL' ? 'All Batches' : batch}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Result Sheet</label>
            <select
              value={currentDmc?.__key || ''}
              onChange={(e) => setActiveDmcId(e.target.value)}
              disabled={filteredDmcs.length === 0}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 disabled:opacity-60"
            >
              {filteredDmcs.length === 0 ? (
                <option value="">No DMC available</option>
              ) : (
                filteredDmcs.map((rec) => (
                  <option key={rec.__key} value={rec.__key}>
                    {rec.examTerm || rec.term || rec.examName || rec.title || 'Examination DMC'}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {dmcLoading ? (
          <p className="text-xs text-slate-500 py-4">Loading Detailed Marks Certificate...</p>
        ) : !currentDmc ? (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
            <Search size={16} className="text-blue-950 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-800">No DMC record found yet</p>
              <p className="mt-0.5">
                Select exam term and batch to view and print your Detailed Marks Certificate (DMC)
                once teachers or admin publish exam marks.
              </p>
            </div>
          </div>
        ) : (
          <div className="border border-slate-300 rounded-xl p-5 space-y-4 bg-white">
            <div className="text-center border-b border-slate-200 pb-3 space-y-0.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-blue-950">
                {COLLEGE_INFO.name}
              </p>
              <p className="text-[11px] text-slate-500">{COLLEGE_INFO.address || 'Mingora, Swat'}</p>
              <h4 className="text-sm font-bold text-slate-900 pt-1">
                DETAILED MARKS CERTIFICATE (DMC) —{' '}
                {currentDmc.examTerm || currentDmc.term || currentDmc.examName || 'Exam Result'}
              </h4>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 block">Student Name</span>
                <span className="font-bold text-slate-900">
                  {currentDmc.studentName || profile?.studentName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Father Name</span>
                <span className="font-bold text-slate-900">
                  {currentDmc.fatherName || profile?.fatherName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Reg # / Roll #</span>
                <span className="font-mono font-bold text-blue-950">
                  {currentDmc.regNumber || regCode || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Class / Batch</span>
                <span className="font-bold text-slate-900">
                  {currentDmc.programOrClass || profile?.programOrClass || '—'} (
                  {currentDmc.sessionBatch || currentDmc.batch || profile?.sessionBatch || '—'})
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b bg-slate-100 text-[11px] uppercase text-slate-700">
                    <th className="py-2 px-3">Subject</th>
                    <th className="py-2 px-3">Obtained Marks</th>
                    <th className="py-2 px-3">Total Marks</th>
                    <th className="py-2 px-3">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {subjects.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-3 px-3 text-center text-xs text-slate-500">
                        Subject-wise marks breakdown not listed on this record.
                      </td>
                    </tr>
                  ) : (
                    subjects.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-2 px-3 font-semibold text-slate-900">{sub.name}</td>
                        <td className="py-2 px-3 text-slate-800">{sub.obtained}</td>
                        <td className="py-2 px-3 text-slate-700">{sub.total}</td>
                        <td className="py-2 px-3 font-bold text-blue-950">{sub.grade}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
              <div className="font-bold text-slate-900">
                Total Marks: <span className="text-blue-950">{totalObtained}</span> / {totalMax}
              </div>
              <div className="font-bold text-slate-900">
                Percentage: <span className="text-emerald-700">{percentage}%</span>
              </div>
              <div className="font-bold text-slate-900">
                Status:{' '}
                <span
                  className={
                    Number(percentage) >= 50 ? 'text-emerald-700' : 'text-rose-700'
                  }
                >
                  {currentDmc.status || (Number(percentage) >= 50 ? 'PASS' : 'NEEDS IMPROVEMENT')}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'leave') {
    const statusBadgeClass = (status) => {
      if (status === 'Approved') {
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      }
      if (status === 'Rejected') {
        return 'bg-rose-50 text-rose-700 border-rose-200';
      }
      return 'bg-amber-50 text-amber-800 border-amber-200';
    };

    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <FileText size={18} className="text-blue-950" />
          <div>
            <h3 className="text-base font-bold text-slate-900">Leave Applications</h3>
            <p className="text-xs text-slate-500">
              Submit leave requests with dates and reason for teacher/admin review.
            </p>
          </div>
        </div>

        {leaveMsg.text && (
          <div
            className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
              leaveMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {leaveMsg.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0" />
            ) : (
              <AlertCircle size={15} className="shrink-0" />
            )}
            <span>{leaveMsg.text}</span>
          </div>
        )}

        <form
          onSubmit={handleCreateLeave}
          className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                <option value="Sick Leave">Sick Leave</option>
                <option value="Family / Urgent Leave">Family / Urgent Leave</option>
                <option value="Academic / Event Leave">Academic / Event Leave</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">From Date</label>
              <input
                type="date"
                required
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">To Date</label>
              <input
                type="date"
                required
                min={fromDate || undefined}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason for Leave</label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Write a brief reason for your leave application..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submittingLeave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white font-semibold disabled:opacity-60"
            >
              <Send size={14} />
              <span>{submittingLeave ? 'Submitting...' : 'Submit Leave Request'}</span>
            </button>
          </div>
        </form>

        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            My Submitted Leave Requests
          </h4>

          {leavesLoading ? (
            <p className="text-xs text-slate-500 py-2">Loading leave history...</p>
          ) : leaves.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No leave applications submitted yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {leaves.map((item) => (
                <div
                  key={item._id}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-blue-950">{item.leaveType}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClass(
                          item.status
                        )}`}
                      >
                        {item.status || 'Pending'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {item.fromDate} → {item.toDate}
                      </span>
                    </div>
                    <p className="text-slate-700 whitespace-pre-line">{item.reason}</p>
                    {item.reviewerNote && (
                      <p className="text-[11px] text-slate-600">
                        <span className="font-semibold">Reviewer Note:</span> {item.reviewerNote}
                        {item.reviewedByName ? ` (${item.reviewedByName})` : ''}
                      </p>
                    )}
                  </div>

                  {item.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => handleWithdrawLeave(item._id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-semibold shrink-0 self-start"
                    >
                      <Trash2 size={13} />
                      <span>Withdraw</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Upcoming modules for remaining sidebar/portal items
  const upcomingMeta = {
    notices: {
      title: 'Notice Board, Chat with Principal & Complaints',
      desc: 'College notices, direct messages with the Principal, and complaint tracking will appear here in the next module.',
      icon: Bell,
    },
    fees: {
      title: 'Students Fee(s)',
      desc: 'Fee challans, paid history, and dues will connect here when we update the Accountant Portal.',
      icon: DollarSign,
    },
  }[activeTab] || {
    title: 'Academic Module',
    desc: 'Module is being prepared.',
    icon: BookOpen,
  };

  const UpcomingIcon = upcomingMeta.icon;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
      <div className="flex items-center gap-2">
        <UpcomingIcon size={18} className="text-blue-950" />
        <h3 className="text-base font-bold text-slate-900">{upcomingMeta.title}</h3>
      </div>
      <p className="text-xs sm:text-sm text-slate-600">{upcomingMeta.desc}</p>
    </div>
  );
}