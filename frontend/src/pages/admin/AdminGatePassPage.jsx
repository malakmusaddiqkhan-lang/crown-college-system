import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DoorOpen,
  Search,
  Clock,
  MessageSquareShare,
  Copy,
  CheckCircle2,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import axiosClient from '../../api/axiosClient';
import { COLLEGE_INFO } from '../../constants/collegeInfo';
import { ADMIN_NAV } from './AdminDashboard';

const AdminGatePassPage = () => {
  const [students, setStudents] = useState([]);
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  // Student search & dropdown
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Gate pass form fields
  const [pickupPersonName, setPickupPersonName] = useState('');
  const [pickupPersonCnic, setPickupPersonCnic] = useState('');
  const [pickupRelation, setPickupRelation] = useState('');
  const [leaveType, setLeaveType] = useState('Short Leave');
  const [reason, setReason] = useState('');
  const [autoOpenWhatsApp, setAutoOpenWhatsApp] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Live clock for automatic check-out detection
  const [liveClock, setLiveClock] = useState(() =>
    new Date().toLocaleTimeString('en-PK', {
      timeZone: 'Asia/Karachi',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
  );

  const [latestPass, setLatestPass] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveClock(
        new Date().toLocaleTimeString('en-PK', {
          timeZone: 'Asia/Karachi',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const loadGatePassData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/gate-passes');
      const stList = res.data?.students || [];
      const gpList = res.data?.passes || [];
      setStudents(stList);
      setPasses(gpList);
      if (stList.length > 0) {
        setSelectedStudentId((prev) => prev || String(stList[0].studentUserId));
      }
      if (gpList.length > 0) {
        setLatestPass((prev) => prev || gpList[0]);
      }
    } catch (err) {
      console.error('Load gate pass data error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGatePassData();
  }, [loadGatePassData]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      [
        s.fullName,
        s.fatherName,
        s.regNumber,
        s.rollNumber,
        s.programOrClass,
        s.guardianPhone,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [students, searchQuery]);

  const selectedStudent = useMemo(
    () =>
      students.find((s) => String(s.studentUserId) === String(selectedStudentId)) || null,
    [students, selectedStudentId]
  );

  async function handleIssueGatePass(e) {
    e.preventDefault();
    setBanner(null);
    setSubmitting(true);
    setCopied(false);

    try {
      const res = await axiosClient.post('/gate-passes', {
        studentUserId: selectedStudentId,
        pickupPersonName,
        pickupPersonCnic,
        pickupRelation,
        leaveType,
        reason,
      });

      const created = res.data?.gatePass || null;
      setLatestPass(created);
      setBanner({
        type: 'success',
        text: res.data?.message || 'Gate pass issued and guardian WhatsApp report prepared.',
      });

      setPickupPersonName('');
      setPickupPersonCnic('');
      setPickupRelation('');
      setReason('');

      await loadGatePassData();

      if (created?.whatsappUrl && autoOpenWhatsApp) {
        window.open(created.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to issue gate pass.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkReturned(id) {
    setBanner(null);
    try {
      const res = await axiosClient.patch(`/gate-passes/${id}/return`);
      setBanner({ type: 'success', text: res.data?.message || 'Marked as returned.' });
      await loadGatePassData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update return status.',
      });
    }
  }

  async function handleDeletePass(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/gate-passes/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'Gate pass deleted.' });
      if (latestPass && String(latestPass._id) === String(id)) {
        setLatestPass(null);
      }
      await loadGatePassData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete gate pass.',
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
    <PortalLayout title="Admin — Student Gate Pass & Guardian WhatsApp" navItems={ADMIN_NAV}>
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

        {/* Issue Gate Pass Form */}
        <form
          onSubmit={handleIssueGatePass}
          className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <DoorOpen size={20} className="text-blue-950" />
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Issue Leave / Short Leave Gate Pass
                </h2>
                <p className="text-xs text-slate-500">
                  Select student, enter visitor/pickup details, auto-record check-out time, and send
                  gate pass + performance review to guardian WhatsApp.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-blue-950 text-white px-3.5 py-2 text-xs font-bold">
              <Clock size={15} className="text-sky-300" />
              <span>Auto Check-Out Time: {liveClock}</span>
            </div>
          </div>

          {/* Search & Select Student */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Search Student (Name, Reg #, Class, Phone)
              </label>
              <div className="relative">
                <Search
                  size={15}
                  className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Type name or registration #..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Student *
              </label>
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                disabled={loading || filteredStudents.length === 0}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-medium"
              >
                {filteredStudents.length === 0 ? (
                  <option value="">No matching students found</option>
                ) : (
                  filteredStudents.map((st) => (
                    <option key={st.studentUserId} value={st.studentUserId}>
                      {st.regNumber || 'No Reg#'} — {st.fullName} ({st.programOrClass || st.wing})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Complete Selected Student Details Card */}
          {selectedStudent && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-blue-950">
                  Selected Student Complete Profile
                </h3>
                <span className="rounded bg-blue-950 text-white px-2.5 py-0.5 text-[11px] font-bold">
                  Reg #: {selectedStudent.regNumber || '—'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Student Name:</span>{' '}
                  <span className="font-bold text-slate-900">{selectedStudent.fullName}</span>
                </div>
                <div>
                  <span className="text-slate-500">Father Name:</span>{' '}
                  <span className="font-bold text-slate-900">
                    {selectedStudent.fatherName || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Wing:</span>{' '}
                  <span className="font-semibold text-slate-800">
                    {selectedStudent.wing || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Class / Program:</span>{' '}
                  <span className="font-bold text-slate-900">
                    {selectedStudent.programOrClass || '—'}{' '}
                    {selectedStudent.section ? `(${selectedStudent.section})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Guardian Name:</span>{' '}
                  <span className="font-bold text-slate-900">
                    {selectedStudent.guardianName || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Guardian WhatsApp:</span>{' '}
                  <span className="font-mono font-bold text-emerald-800">
                    {selectedStudent.guardianPhone || 'Not Set'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Roll #:</span>{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {selectedStudent.rollNumber || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Address:</span>{' '}
                  <span className="text-slate-800">{selectedStudent.address || '—'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Pickup Person & Leave Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Person Name (Taking Student) *
              </label>
              <input
                type="text"
                required
                value={pickupPersonName}
                onChange={(e) => setPickupPersonName(e.target.value)}
                placeholder="Full name of visitor / guardian"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                CNIC No *
              </label>
              <input
                type="text"
                required
                value={pickupPersonCnic}
                onChange={(e) => setPickupPersonCnic(e.target.value)}
                placeholder="15602-XXXXXXX-X"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Relation with Student *
              </label>
              <input
                type="text"
                required
                value={pickupRelation}
                onChange={(e) => setPickupRelation(e.target.value)}
                placeholder="Father / Uncle / Brother / Mother"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Leave Type *
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm font-medium"
              >
                <option value="Short Leave">Short Leave</option>
                <option value="Full Day Leave">Full Day Leave</option>
                <option value="Medical / Emergency">Medical / Emergency</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-end text-xs">
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Leave Reason / Notes (optional)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Medical checkup, family urgent work..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoOpenWhatsApp}
                  onChange={(e) => setAutoOpenWhatsApp(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Auto-open WhatsApp</span>
              </label>

              <button
                type="submit"
                disabled={submitting || !selectedStudentId}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-60"
              >
                <MessageSquareShare size={16} />
                <span>{submitting ? 'Issuing...' : 'Issue Pass & Send WhatsApp'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Latest Gate Pass & Guardian WhatsApp + Performance Review Preview */}
        {latestPass && (
          <div className="bg-white rounded-xl border-2 border-blue-950 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src={COLLEGE_INFO.logoPath}
                  alt="Crown College Logo"
                  className="w-11 h-11 rounded-full border border-slate-300 p-0.5 object-contain shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div>
                  <h3 className="text-sm font-extrabold text-blue-950 uppercase">
                    {COLLEGE_INFO.name} — Gate Pass #{latestPass.passNumber}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    {COLLEGE_INFO.address} • Check-Out: <strong>{latestPass.checkOutFormatted}</strong>{' '}
                    ({latestPass.dateStr})
                  </p>
                </div>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                {latestPass.whatsappUrl && (
                  <a
                    href={latestPass.whatsappUrl}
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
                  onClick={() => handleCopyMessage(latestPass.whatsappMessage)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  {copied ? <CheckCircle2 size={14} className="text-emerald-700" /> : <Copy size={14} />}
                  <span>{copied ? 'Copied' : 'Copy Report'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white px-3 py-2 text-xs font-semibold"
                >
                  <Printer size={14} />
                  <span>Print Pass</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div>
                <span className="text-slate-500">Student:</span>{' '}
                <span className="font-bold text-slate-900">{latestPass.studentName}</span>
              </div>
              <div>
                <span className="text-slate-500">Reg # / Class:</span>{' '}
                <span className="font-bold text-slate-900">
                  {latestPass.regNumber || '—'} ({latestPass.programOrClass || '—'})
                </span>
              </div>
              <div>
                <span className="text-slate-500">Pickup Person:</span>{' '}
                <span className="font-bold text-slate-900">
                  {latestPass.pickupPersonName} ({latestPass.pickupRelation})
                </span>
              </div>
              <div>
                <span className="text-slate-500">CNIC / Time:</span>{' '}
                <span className="font-mono font-bold text-blue-950">
                  {latestPass.pickupPersonCnic} • {latestPass.checkOutFormatted}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
              <p className="text-xs font-bold text-emerald-950 mb-1.5">
                Guardian WhatsApp Message (Includes Gate Pass + Student Performance Review Report):
              </p>
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed">
                {latestPass.whatsappMessage}
              </pre>
            </div>
          </div>
        )}

        {/* Gate Pass History Table */}
        <div className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Issued Gate Passes Log ({passes.length})
          </h3>
          {passes.length === 0 ? (
            <p className="text-xs text-slate-500">No gate passes issued yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b text-slate-700">
                    <th className="py-2 px-2.5">Pass #</th>
                    <th className="py-2 px-2.5">Student</th>
                    <th className="py-2 px-2.5">Person & Relation</th>
                    <th className="py-2 px-2.5">CNIC</th>
                    <th className="py-2 px-2.5">Check-Out</th>
                    <th className="py-2 px-2.5">Status</th>
                    <th className="py-2 px-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {passes.map((gp) => (
                    <tr key={gp._id}>
                      <td className="py-2 px-2.5 font-mono font-bold text-blue-950">
                        {gp.passNumber}
                      </td>
                      <td className="py-2 px-2.5">
                        <p className="font-semibold text-slate-900">{gp.studentName}</p>
                        <p className="text-[11px] text-slate-500">
                          {gp.regNumber || '—'} • {gp.programOrClass || '—'}
                        </p>
                      </td>
                      <td className="py-2 px-2.5">
                        <p className="font-semibold text-slate-800">{gp.pickupPersonName}</p>
                        <p className="text-[11px] text-slate-500">
                          {gp.pickupRelation} ({gp.leaveType})
                        </p>
                      </td>
                      <td className="py-2 px-2.5 font-mono">{gp.pickupPersonCnic}</td>
                      <td className="py-2 px-2.5">
                        <p className="font-semibold">{gp.checkOutFormatted}</p>
                        <p className="text-[11px] text-slate-500">{gp.dateStr}</p>
                      </td>
                      <td className="py-2 px-2.5">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            gp.status === 'Returned'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {gp.status}
                        </span>
                      </td>
                      <td className="py-2 px-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLatestPass(gp)}
                            className="rounded border border-slate-300 bg-white hover:bg-slate-50 px-2 py-1 text-[11px] font-semibold"
                          >
                            View / WhatsApp
                          </button>
                          {gp.status !== 'Returned' && (
                            <button
                              type="button"
                              onClick={() => handleMarkReturned(gp._id)}
                              className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 px-2 py-1 text-[11px] font-semibold"
                            >
                              <RotateCcw size={11} /> Returned
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeletePass(gp._id)}
                            className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 text-rose-700 px-2 py-1 text-[11px] font-semibold"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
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

export default AdminGatePassPage;