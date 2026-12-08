import React, { useEffect, useMemo, useRef, useState } from 'react';
import BarcodeCardModal from './BarcodeCardModal';
import axiosClient from '../api/axiosClient';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

function buildGuardianWhatsAppUrl({
  guardianPhone,
  guardianName,
  studentName,
  regNumber,
  programOrClass,
  wing,
  attendanceDate,
  status,
  notes,
}) {
  const formattedPhone = formatWhatsAppPhone(guardianPhone);
  if (!formattedPhone) return '';

  const classInfo = [programOrClass, wing].filter(Boolean).join(' — ');
  const lines = [
    `*Crown College System — Attendance Update*`,
    `Dear ${guardianName || 'Parent/Guardian'},`,
    `Attendance for *${studentName}* (Reg #: ${regNumber || 'N/A'}) has been recorded as *${status.toUpperCase()}* on *${attendanceDate}*.`,
    classInfo ? `Class/Wing: ${classInfo}` : '',
    notes ? `Remarks: ${notes}` : '',
    `Regards, Admin Office — Crown College`,
  ].filter(Boolean);

  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename, headers, rows) {
  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function AdminAttendancePanel({ students = [], staff = [] }) {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scanNotes, setScanNotes] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Manual entry state (supports students, teachers, accountants)
  const [manualRoleFilter, setManualRoleFilter] = useState('all');
  const [manualSearch, setManualSearch] = useState('');
  const [manualUserId, setManualUserId] = useState('');
  const [manualStatus, setManualStatus] = useState('Present');
  const [manualNotes, setManualNotes] = useState('');

  // Records & filters
  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [filterRole, setFilterRole] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSearch, setFilterSearch] = useState('');

  // Barcode ID card modal
  const [cardPerson, setCardPerson] = useState(null);
  const scanInputRef = useRef(null);

  // Lookup maps for student guardian info & staff details
  const studentLookupByUserId = useMemo(() => {
    const map = new Map();
    students.forEach((s) => {
      const uObj = typeof s.user === 'object' && s.user !== null ? s.user : null;
      const uIdObj = typeof s.userId === 'object' && s.userId !== null ? s.userId : null;
      const resolvedUserId = String(uObj?._id || uIdObj?._id || s.user || s.userId || s._id || '');
      if (resolvedUserId) {
        map.set(resolvedUserId, s);
      }
      const regCode = String(s.officeUse?.regNumber || s.regNumber || '').trim();
      if (regCode) {
        map.set(`code:${regCode}`, s);
      }
    });
    return map;
  }, [students]);

  // Combine students & staff into selectable list for manual attendance & ID cards
  const selectablePeople = useMemo(() => {
    const mappedStudents = students.map((s) => {
      const uObj = typeof s.user === 'object' && s.user !== null ? s.user : null;
      const uIdObj = typeof s.userId === 'object' && s.userId !== null ? s.userId : null;
      const resolvedUserId = uObj?._id || uIdObj?._id || s.user || s.userId || s._id;
      const resolvedName =
        s.studentName || uObj?.fullName || uIdObj?.fullName || s.fullName || 'Student';
      const resolvedCode =
        s.officeUse?.regNumber ||
        s.regNumber ||
        uObj?.username ||
        uIdObj?.username ||
        s.username ||
        '';
      const classLabel = [s.programOrClass, s.section ? `(${s.section})` : '']
        .filter(Boolean)
        .join(' ');

      return {
        userId: resolvedUserId,
        fullName: resolvedName,
        role: 'student',
        code: resolvedCode,
        detail: classLabel || s.wing || 'Student',
        programOrClass: s.programOrClass || '',
        wing: s.wing || '',
        guardianName: s.guardian?.name || '',
        guardianPhone: s.guardian?.contactNumber || '',
      };
    });

    const mappedStaff = staff.map((st) => {
      const uObj = typeof st.user === 'object' && st.user !== null ? st.user : null;
      const uIdObj = typeof st.userId === 'object' && st.userId !== null ? st.userId : null;
      const resolvedUserId = uObj?._id || uIdObj?._id || st.user || st.userId || st._id;
      const resolvedName = uObj?.fullName || uIdObj?.fullName || st.fullName || 'Staff';
      const rawRole = uObj?.role || uIdObj?.role || st.staffRole || st.role;
      const resolvedCode =
        st.employeeId ||
        st.staffProfile?.employeeId ||
        uObj?.username ||
        uIdObj?.username ||
        st.username ||
        '';

      return {
        userId: resolvedUserId,
        fullName: resolvedName,
        role: rawRole === 'accountant' ? 'accountant' : 'teacher',
        code: resolvedCode,
        detail: st.designation || st.staffProfile?.designation || st.assignedWing || 'Staff',
      };
    });

    return [...mappedStudents, ...mappedStaff].filter((p) => p.userId);
  }, [students, staff]);

  const filteredManualPeople = useMemo(() => {
    const q = manualSearch.trim().toLowerCase();
    return selectablePeople.filter((p) => {
      if (manualRoleFilter !== 'all' && p.role !== manualRoleFilter) return false;
      if (!q) return true;
      return (
        String(p.fullName || '').toLowerCase().includes(q) ||
        String(p.code || '').toLowerCase().includes(q) ||
        String(p.detail || '').toLowerCase().includes(q)
      );
    });
  }, [selectablePeople, manualRoleFilter, manualSearch]);

  useEffect(() => {
    if (filteredManualPeople.length > 0) {
      const exists = filteredManualPeople.some((p) => String(p.userId) === String(manualUserId));
      if (!exists) setManualUserId(String(filteredManualPeople[0].userId));
    } else {
      setManualUserId('');
    }
  }, [filteredManualPeople, manualUserId]);

  async function fetchRecords() {
    setLoadingRecords(true);
    try {
      const params = new URLSearchParams();
      if (selectedDate) params.set('date', selectedDate);
      if (filterRole) params.set('role', filterRole);
      if (filterStatus) params.set('status', filterStatus);
      if (filterSearch.trim()) params.set('search', filterSearch.trim());

      const res = await axiosClient.get(`/attendance?${params.toString()}`);
      setRecords(res.data?.records || []);
    } catch (err) {
      console.error('Error loading attendance records:', err);
    } finally {
      setLoadingRecords(false);
    }
  }

  useEffect(() => {
    fetchRecords();
  }, [selectedDate, filterRole, filterStatus]);

  function resolveStudentProfile(rec) {
    const recUserId =
      typeof rec.userId === 'object' && rec.userId !== null ? rec.userId._id : rec.userId;
    return (
      studentLookupByUserId.get(String(recUserId || '')) ||
      studentLookupByUserId.get(`code:${String(rec.identifierCode || '').trim()}`) ||
      null
    );
  }

  async function handleBarcodeSubmit(e) {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await axiosClient.post('/attendance/barcode-scan', {
        code,
        date: selectedDate,
        notes: scanNotes,
      });

      const matchedStudent = studentLookupByUserId.get(`code:${code}`);
      const waUrl = matchedStudent
        ? buildGuardianWhatsAppUrl({
            guardianPhone: matchedStudent.guardian?.contactNumber,
            guardianName: matchedStudent.guardian?.name,
            studentName: matchedStudent.studentName,
            regNumber: matchedStudent.officeUse?.regNumber || code,
            programOrClass: matchedStudent.programOrClass,
            wing: matchedStudent.wing,
            attendanceDate: selectedDate,
            status: 'Present',
            notes: scanNotes,
          })
        : '';

      setFeedback({
        type: 'success',
        text: res.data?.message || 'Marked Present!',
        whatsappUrl: waUrl,
        whatsappLabel: matchedStudent
          ? `Send WhatsApp to ${matchedStudent.guardian?.name || 'Guardian'}`
          : '',
      });
      setBarcodeInput('');
      setScanNotes('');
      fetchRecords();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Scan failed. Check Reg # / Employee ID.',
      });
    } finally {
      setSubmitting(false);
      scanInputRef.current?.focus();
    }
  }

  async function handleManualSubmit(e) {
    e.preventDefault();
    if (!manualUserId) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await axiosClient.post('/attendance/manual', {
        userId: manualUserId,
        status: manualStatus,
        date: selectedDate,
        notes: manualNotes,
      });

      const person = selectablePeople.find((p) => String(p.userId) === String(manualUserId));
      const waUrl =
        person?.role === 'student'
          ? buildGuardianWhatsAppUrl({
              guardianPhone: person.guardianPhone,
              guardianName: person.guardianName,
              studentName: person.fullName,
              regNumber: person.code,
              programOrClass: person.programOrClass,
              wing: person.wing,
              attendanceDate: selectedDate,
              status: manualStatus,
              notes: manualNotes,
            })
          : '';

      setFeedback({
        type: 'success',
        text: res.data?.message || 'Attendance saved!',
        whatsappUrl: waUrl,
        whatsappLabel:
          person?.role === 'student'
            ? `Send WhatsApp to ${person.guardianName || 'Guardian'}`
            : '',
      });
      setManualNotes('');
      fetchRecords();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not save attendance.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleDownloadStudentCsv() {
    const studentRows = records.filter((r) => r.role === 'student');
    if (studentRows.length === 0) {
      setFeedback({ type: 'error', text: 'No student attendance records to download for this view.' });
      return;
    }

    const headers = [
      'Date',
      'Reg Number',
      'Student Name',
      'Father Name',
      'Wing',
      'Class / Program',
      'Section',
      'Status',
      'Guardian Name',
      'Guardian Contact',
      'Source',
      'Marked By',
      'Notes',
    ];

    const rows = studentRows.map((rec) => {
      const profile = resolveStudentProfile(rec);
      return [
        rec.attendanceDate,
        rec.identifierCode,
        rec.fullName,
        profile?.fatherName || '',
        rec.wing || profile?.wing || '',
        rec.programOrClass || profile?.programOrClass || '',
        rec.section || profile?.section || '',
        rec.status,
        profile?.guardian?.name || '',
        profile?.guardian?.contactNumber || '',
        rec.source,
        rec.markedByName || '',
        rec.notes || '',
      ];
    });

    triggerCsvDownload(`student-attendance-${selectedDate || 'all'}.csv`, headers, rows);
  }

  function handleDownloadStaffCsv() {
    const staffRows = records.filter((r) => r.role === 'teacher' || r.role === 'accountant');
    if (staffRows.length === 0) {
      setFeedback({ type: 'error', text: 'No staff attendance records to download for this view.' });
      return;
    }

    const headers = [
      'Date',
      'Employee ID',
      'Staff Name',
      'Role',
      'Wing / Department',
      'Status',
      'Source',
      'Marked By',
      'Notes',
    ];

    const rows = staffRows.map((rec) => [
      rec.attendanceDate,
      rec.identifierCode,
      rec.fullName,
      rec.role,
      rec.wing || rec.programOrClass || '',
      rec.status,
      rec.source,
      rec.markedByName || '',
      rec.notes || '',
    ]);

    triggerCsvDownload(`staff-attendance-${selectedDate || 'all'}.csv`, headers, rows);
  }

  const selectedPersonObj = selectablePeople.find((p) => String(p.userId) === String(manualUserId));
  const studentCountInLog = records.filter((r) => r.role === 'student').length;
  const staffCountInLog = records.filter(
    (r) => r.role === 'teacher' || r.role === 'accountant'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow-sm border border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-800">
            Unified Attendance System (Students, Teachers & Accountants)
          </h2>
          <p className="text-xs text-slate-500">
            Barcode scan marks Present instantly • Guardian WhatsApp alerts • Separate Student & Staff CSV downloads
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-medium text-slate-700">Attendance Date:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
          />
          <button
            type="button"
            onClick={handleDownloadStudentCsv}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            Download Students CSV ({studentCountInLog})
          </button>
          <button
            type="button"
            onClick={handleDownloadStaffCsv}
            className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Download Staff CSV ({staffCountInLog})
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm font-medium border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.whatsappUrl && (
            <a
              href={feedback.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
            >
              {feedback.whatsappLabel || 'Send to Guardian WhatsApp'}
            </a>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleBarcodeSubmit}
          className="rounded-xl bg-white p-5 shadow-sm border border-slate-200 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800">Barcode Scan Station (Mark Present)</h3>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
              Present Only
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Scan a Student ID Card (Reg #) or Staff ID Card (Employee ID) using a barcode scanner or type the code and press Enter.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Scan / Enter Reg # or Employee ID
            </label>
            <input
              ref={scanInputRef}
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="e.g., CCS-2026-001 or EMP-TCH-01"
              autoFocus
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Optional Note
            </label>
            <input
              type="text"
              value={scanNotes}
              onChange={(e) => setScanNotes(e.target.value)}
              placeholder="Optional remark..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting ? 'Recording...' : 'Scan & Mark Present'}
          </button>
        </form>

        <form
          onSubmit={handleManualSubmit}
          className="rounded-xl bg-white p-5 shadow-sm border border-slate-200 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800">Manual Attendance & Barcode Card</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              Admin Control
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role Filter</label>
              <select
                value={manualRoleFilter}
                onChange={(e) => setManualRoleFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="all">All (Students & Staff)</option>
                <option value="student">Students Only</option>
                <option value="teacher">Teachers Only</option>
                <option value="accountant">Accountants Only</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={manualStatus}
                onChange={(e) => setManualStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Leave">Leave</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Search by Name or ID (Reg # / Employee ID)
            </label>
            <input
              type="text"
              value={manualSearch}
              onChange={(e) => setManualSearch(e.target.value)}
              placeholder="Type name or ID (e.g., Bilal Ahmad or CCS-1001)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Student / Teacher / Accountant ({filteredManualPeople.length})
            </label>
            <select
              value={manualUserId}
              onChange={(e) => setManualUserId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {filteredManualPeople.length === 0 ? (
                <option value="">No matching students or staff found</option>
              ) : (
                filteredManualPeople.map((person) => (
                  <option key={person.userId} value={person.userId}>
                    {person.fullName} — [{person.role.toUpperCase()}] ({person.code || 'No ID'}) • {person.detail}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Note</label>
            <input
              type="text"
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="e.g., Sick leave, late arrival..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={submitting || !manualUserId}
              className="flex-1 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
            >
              Save Manual Attendance
            </button>

            {selectedPersonObj?.code && (
              <button
                type="button"
                onClick={() =>
                  setCardPerson({
                    fullName: selectedPersonObj.fullName,
                    role: selectedPersonObj.role,
                    subtitle: selectedPersonObj.detail,
                    code: selectedPersonObj.code,
                  })
                }
                className="rounded-lg border border-blue-900 bg-blue-50 px-3 py-2.5 text-sm font-semibold text-blue-900 hover:bg-blue-100"
              >
                Barcode ID Card
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-slate-800">Attendance Log ({records.length})</h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchRecords()}
              placeholder="Search name, ID, class..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="">All Roles</option>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
              <option value="accountant">Accountant</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
              <option value="Leave">Leave</option>
            </select>
            <button
              type="button"
              onClick={fetchRecords}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-xs uppercase text-slate-600">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">ID / Reg #</th>
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Class / Wing</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Source</th>
                <th className="py-2.5 px-3">Marked By</th>
                <th className="py-2.5 px-3">Guardian WhatsApp</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loadingRecords ? (
                <tr>
                  <td colSpan="9" className="py-6 text-center text-slate-500">
                    Loading attendance records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-6 text-center text-slate-500">
                    No attendance records found for the selected filters.
                  </td>
                </tr>
              ) : (
                records.map((rec) => {
                  const studentProfile =
                    rec.role === 'student' ? resolveStudentProfile(rec) : null;
                  const waUrl =
                    rec.role === 'student'
                      ? buildGuardianWhatsAppUrl({
                          guardianPhone: studentProfile?.guardian?.contactNumber,
                          guardianName: studentProfile?.guardian?.name,
                          studentName: rec.fullName,
                          regNumber: rec.identifierCode,
                          programOrClass: rec.programOrClass || studentProfile?.programOrClass,
                          wing: rec.wing || studentProfile?.wing,
                          attendanceDate: rec.attendanceDate,
                          status: rec.status,
                          notes: rec.notes,
                        })
                      : '';

                  return (
                    <tr key={rec._id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 whitespace-nowrap">{rec.attendanceDate}</td>
                      <td className="py-2.5 px-3 font-mono text-xs">{rec.identifierCode}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{rec.fullName}</td>
                      <td className="py-2.5 px-3 capitalize">{rec.role}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">
                        {rec.programOrClass || rec.wing || '—'}
                      </td>
                      <td className="py-2.5 px-3">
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
                      <td className="py-2.5 px-3 text-xs text-slate-600">{rec.source}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-500">
                        {rec.markedByName || '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        {rec.role === 'student' ? (
                          waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-green-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-green-700"
                            >
                              WhatsApp
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">No Phone</span>
                          )
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BarcodeCardModal person={cardPerson} onClose={() => setCardPerson(null)} />
    </div>
  );
}