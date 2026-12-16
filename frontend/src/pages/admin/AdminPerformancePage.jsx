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
  Download,
  FileSpreadsheet,
  CalendarCheck2,
} from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import axiosClient from '../../api/axiosClient';
import { COLLEGE_INFO } from '../../constants/collegeInfo';
import { ADMIN_NAV, ADMIN_SIDEBAR_NAV } from './AdminDashboard';

function formatWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtmlCell(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function parseAttendanceDateParts(rawValue) {
  const raw = String(rawValue || '').trim();
  if (!raw) {
    return {
      isoDate: 'N/A',
      displayDate: 'N/A',
      dayName: '—',
      monthKey: 'Unknown',
      monthLabel: 'Unknown',
      yearLabel: '—',
      sortKey: '',
    };
  }

  const ymdMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  let dateObj = null;

  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    dateObj = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  } else if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    dateObj = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  } else {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) {
    return {
      isoDate: raw,
      displayDate: raw,
      dayName: '—',
      monthKey: 'Unknown',
      monthLabel: 'Unknown',
      yearLabel: '—',
      sortKey: raw,
    };
  }

  const isoDate = dateObj.toISOString().slice(0, 10);
  const monthKey = isoDate.slice(0, 7); // YYYY-MM
  const yearLabel = isoDate.slice(0, 4);
  const displayDate = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dateObj);
  const dayName = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dateObj);
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dateObj);

  return {
    isoDate,
    displayDate,
    dayName,
    monthKey,
    monthLabel,
    yearLabel,
    sortKey: isoDate,
  };
}

function getRecordRawDate(rec) {
  return (
    rec?.attendanceDate ||
    rec?.date ||
    rec?.dateRecorded ||
    rec?.markedDate ||
    rec?.createdAt ||
    ''
  );
}

function normalizeStudentItem(raw, idx = 0) {
  const profile = raw?.studentProfile || raw?.profile || {};
  const userObj =
    typeof raw?.user === 'object' && raw?.user !== null
      ? raw.user
      : typeof raw?.userId === 'object' && raw?.userId !== null
      ? raw.userId
      : {};

  const studentUserId = String(
    raw?.studentUserId ||
      userObj?._id ||
      (raw?.role === 'student' ? raw?._id : '') ||
      (typeof raw?.userId === 'string' ? raw.userId : '') ||
      ''
  );

  const studentProfileId = String(
    raw?.studentProfileId ||
      profile?._id ||
      (!studentUserId ? raw?._id : '') ||
      `student-${idx}`
  );

  const primaryId = studentUserId || studentProfileId;

  return {
    ...raw,
    _id: primaryId,
    studentUserId,
    studentProfileId,
    fullName:
      raw?.fullName ||
      raw?.studentName ||
      userObj?.fullName ||
      profile?.fullName ||
      raw?.name ||
      'Unnamed Student',
    regNumber:
      raw?.regNumber ||
      raw?.registrationNumber ||
      raw?.rollNumber ||
      profile?.regNumber ||
      profile?.registrationNumber ||
      '',
    programOrClass:
      raw?.programOrClass ||
      raw?.className ||
      profile?.programOrClass ||
      profile?.className ||
      '',
    wing: raw?.wing || profile?.wing || '',
    section: raw?.section || profile?.section || '',
    sessionBatch: raw?.sessionBatch || profile?.sessionBatch || '',
    guardianName:
      raw?.guardianName ||
      raw?.guardian?.name ||
      profile?.guardianName ||
      profile?.guardian?.name ||
      '',
    guardianPhone:
      raw?.guardianPhone ||
      raw?.guardian?.contactNumber ||
      raw?.guardian?.phone ||
      profile?.guardianPhone ||
      profile?.guardian?.contactNumber ||
      profile?.phone ||
      raw?.phone ||
      '',
  };
}

function extractArrayFromPayload(payload, keys = []) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  if (payload.data && typeof payload.data === 'object') {
    if (Array.isArray(payload.data)) return payload.data;
    for (const key of keys) {
      if (Array.isArray(payload.data[key])) return payload.data[key];
    }
  }
  return [];
}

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

  // Student complete attendance records state when Category === 'Attendance'
  const [studentAttendance, setStudentAttendance] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  const [whatsappShare, setWhatsappShare] = useState(null);
  const [copied, setCopied] = useState(false);

  const isAttendanceMode = category === 'Attendance';

  const fetchFallbackStudents = useCallback(async () => {
    const endpoints = [
      { url: '/admin/students', params: {} },
      { url: '/admin/users', params: { role: 'student' } },
    ];

    for (const ep of endpoints) {
      try {
        const res = await axiosClient.get(ep.url, { params: ep.params });
        const list = extractArrayFromPayload(res.data, ['students', 'users', 'data', 'items']);
        if (list.length > 0) {
          return list
            .filter((item) => !item?.role || item.role === 'student')
            .map((item, idx) => normalizeStudentItem(item, idx));
        }
      } catch {
        // Try next fallback endpoint
      }
    }
    return [];
  }, []);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterStudentId) params.studentUserId = filterStudentId;
      if (filterCategory) params.category = filterCategory;

      let rawStudents = [];
      let recList = [];
      let shareData = null;

      try {
        const res = await axiosClient.get('/performance', { params });
        rawStudents = extractArrayFromPayload(res.data, ['students', 'enrolledStudents']);
        recList = extractArrayFromPayload(res.data, ['records', 'performanceRecords']);
        if (filterStudentId && res.data?.whatsappShare) {
          shareData = res.data.whatsappShare;
        }
      } catch (perfErr) {
        console.warn('Primary /performance load failed, falling back to student directory:', perfErr);
      }

      let normalizedStudents = rawStudents.map((st, idx) => normalizeStudentItem(st, idx));
      if (normalizedStudents.length === 0) {
        normalizedStudents = await fetchFallbackStudents();
      }

      setStudents(normalizedStudents);
      setRecords(recList);
      if (shareData) {
        setWhatsappShare(shareData);
      }

      if (normalizedStudents.length > 0) {
        setStudentUserId((prev) => {
          const exists = normalizedStudents.some(
            (s) => String(s.studentUserId || s.studentProfileId) === String(prev)
          );
          return exists
            ? prev
            : String(
                normalizedStudents[0].studentUserId || normalizedStudents[0].studentProfileId
              );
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
          'Could not load students. Please verify backend connection and refresh.',
      });
    } finally {
      setLoading(false);
    }
  }, [filterStudentId, filterCategory, fetchFallbackStudents]);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) =>
      [st.fullName, st.regNumber, st.programOrClass, st.wing, st.guardianName]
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

  const selectedStudent = useMemo(
    () =>
      students.find(
        (s) => String(s.studentUserId || s.studentProfileId) === String(studentUserId)
      ) || null,
    [students, studentUserId]
  );

  const loadStudentAttendance = useCallback(async (studentObj) => {
    if (!studentObj) {
      setStudentAttendance([]);
      return;
    }

    setLoadingAttendance(true);
    try {
      const targetIds = new Set(
        [
          studentObj.studentUserId,
          studentObj.studentProfileId,
          studentObj._id,
        ]
          .filter(Boolean)
          .map((id) => String(id).trim())
      );
      const targetCode = String(studentObj.regNumber || '').trim().toLowerCase();
      const targetName = String(studentObj.fullName || '').trim().toLowerCase();

      const res = await axiosClient.get('/attendance', {
        params: { role: 'student' },
      });
      const allStudentRecords = extractArrayFromPayload(res.data, [
        'records',
        'attendance',
        'data',
      ]);

      const matched = allStudentRecords
        .filter((rec) => {
          const candidateIds = [
            typeof rec.userId === 'object' && rec.userId !== null ? rec.userId._id : rec.userId,
            typeof rec.studentUserId === 'object' && rec.studentUserId !== null
              ? rec.studentUserId._id
              : rec.studentUserId,
            typeof rec.studentId === 'object' && rec.studentId !== null
              ? rec.studentId._id
              : rec.studentId,
            rec.studentProfileId,
          ]
            .filter(Boolean)
            .map((id) => String(id).trim());

          if (candidateIds.some((cid) => targetIds.has(cid))) return true;

          const recCode = String(
            rec.identifierCode || rec.regNumber || rec.registrationNumber || ''
          )
            .trim()
            .toLowerCase();
          if (targetCode && recCode && recCode === targetCode) return true;

          const recName = String(rec.fullName || rec.studentName || '').trim().toLowerCase();
          if (!targetCode && targetName && recName === targetName) return true;

          return false;
        })
        .sort((a, b) => {
          const keyA = parseAttendanceDateParts(getRecordRawDate(a)).sortKey;
          const keyB = parseAttendanceDateParts(getRecordRawDate(b)).sortKey;
          return keyB.localeCompare(keyA);
        });

      setStudentAttendance(matched);
    } catch (err) {
      console.error('Error loading student attendance:', err);
      setStudentAttendance([]);
    } finally {
      setLoadingAttendance(false);
    }
  }, []);

  useEffect(() => {
    if (isAttendanceMode && selectedStudent) {
      loadStudentAttendance(selectedStudent);
    } else if (!selectedStudent) {
      setStudentAttendance([]);
    }
  }, [isAttendanceMode, selectedStudent, loadStudentAttendance]);

  const attendanceSummary = useMemo(() => {
    const total = studentAttendance.length;
    const present = studentAttendance.filter(
      (r) => String(r.status || '').toLowerCase() === 'present'
    ).length;
    const absent = studentAttendance.filter(
      (r) => String(r.status || '').toLowerCase() === 'absent'
    ).length;
    const leave = studentAttendance.filter(
      (r) => String(r.status || '').toLowerCase() === 'leave'
    ).length;
    const percentage = total > 0 ? Number(((present / total) * 100).toFixed(1)) : 0;
    return { total, present, absent, leave, percentage };
  }, [studentAttendance]);

  const monthlyAttendanceBreakdown = useMemo(() => {
    const map = new Map();

    for (const rec of studentAttendance) {
      const parts = parseAttendanceDateParts(getRecordRawDate(rec));
      const key = parts.monthKey || 'Unknown';
      if (!map.has(key)) {
        map.set(key, {
          monthKey: key,
          monthLabel: parts.monthLabel || key,
          yearLabel: parts.yearLabel || '—',
          total: 0,
          present: 0,
          absent: 0,
          leave: 0,
        });
      }
      const bucket = map.get(key);
      bucket.total += 1;
      const st = String(rec.status || '').toLowerCase();
      if (st === 'present') bucket.present += 1;
      else if (st === 'absent') bucket.absent += 1;
      else if (st === 'leave') bucket.leave += 1;
    }

    return Array.from(map.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((m) => ({
        ...m,
        percentage: m.total > 0 ? Number(((m.present / m.total) * 100).toFixed(1)) : 0,
      }));
  }, [studentAttendance]);

  const yearlyAttendanceBreakdown = useMemo(() => {
    const map = new Map();

    for (const rec of studentAttendance) {
      const parts = parseAttendanceDateParts(getRecordRawDate(rec));
      const yr = parts.yearLabel && parts.yearLabel !== '—' ? parts.yearLabel : 'Unknown';
      if (!map.has(yr)) {
        map.set(yr, {
          yearLabel: yr,
          total: 0,
          present: 0,
          absent: 0,
          leave: 0,
        });
      }
      const bucket = map.get(yr);
      bucket.total += 1;
      const st = String(rec.status || '').toLowerCase();
      if (st === 'present') bucket.present += 1;
      else if (st === 'absent') bucket.absent += 1;
      else if (st === 'leave') bucket.leave += 1;
    }

    return Array.from(map.values())
      .sort((a, b) => a.yearLabel.localeCompare(b.yearLabel))
      .map((y) => ({
        ...y,
        percentage: y.total > 0 ? Number(((y.present / y.total) * 100).toFixed(1)) : 0,
      }));
  }, [studentAttendance]);

  const attendanceShare = useMemo(() => {
    if (!selectedStudent) return null;
    const guardianName = selectedStudent.guardianName || selectedStudent.guardian?.name || 'Guardian';
    const guardianPhone =
      selectedStudent.guardianPhone || selectedStudent.guardian?.contactNumber || '';
    const formattedPhone = formatWhatsAppPhone(guardianPhone);

    const absentDates = studentAttendance
      .filter((r) => String(r.status || '').toLowerCase() === 'absent')
      .map((r) => {
        const parts = parseAttendanceDateParts(getRecordRawDate(r));
        return parts.isoDate !== 'N/A' ? `${parts.isoDate} (${parts.dayName})` : parts.displayDate;
      });

    const monthlyLines = monthlyAttendanceBreakdown.map(
      (m) => `• ${m.monthLabel}: ${m.present}/${m.total} Present (${m.percentage}%)`
    );

    const messageLines = [
      `*${COLLEGE_INFO.name || 'Crown College System'} — Attendance Report (Monthly & Yearly)*`,
      `Dear ${guardianName},`,
      `Student: *${selectedStudent.fullName}* (Reg #: ${selectedStudent.regNumber || 'N/A'})`,
      selectedStudent.programOrClass
        ? `Class/Program: ${selectedStudent.programOrClass}`
        : '',
      `*Yearly / Overall Summary:* ${attendanceSummary.present}/${attendanceSummary.total} Present | Absent: ${attendanceSummary.absent} | Leave: ${attendanceSummary.leave} | *${attendanceSummary.percentage}%*`,
      monthlyLines.length > 0 ? `*Monthly Breakdown:*\n${monthlyLines.join('\n')}` : '',
      absentDates.length > 0
        ? `Absent Dates: ${absentDates.slice(0, 10).join(', ')}${
            absentDates.length > 10 ? ` (+${absentDates.length - 10} more)` : ''
          }`
        : 'Absent Dates: None',
      remarks ? `Admin Note: ${remarks}` : '',
    ].filter(Boolean);

    const whatsappMessage = messageLines.join('\n');
    const whatsappUrl = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(whatsappMessage)}`
      : '';

    return {
      guardianName,
      guardianPhone,
      whatsappMessage,
      whatsappUrl,
    };
  }, [
    selectedStudent,
    studentAttendance,
    attendanceSummary,
    monthlyAttendanceBreakdown,
    remarks,
  ]);

  function getSortedChronologicalAttendance() {
    return [...studentAttendance].sort((a, b) => {
      const keyA = parseAttendanceDateParts(getRecordRawDate(a)).sortKey;
      const keyB = parseAttendanceDateParts(getRecordRawDate(b)).sortKey;
      return keyA.localeCompare(keyB);
    });
  }

  function handleDownloadStudentAttendanceExcel() {
    if (!selectedStudent) {
      setBanner({
        type: 'error',
        text: 'Please select a student first before downloading attendance Excel.',
      });
      return;
    }
    if (studentAttendance.length === 0) {
      setBanner({
        type: 'error',
        text: `No attendance records found for ${selectedStudent.fullName}.`,
      });
      return;
    }

    const chronologicalRows = getSortedChronologicalAttendance();
    const todayIso = new Date().toISOString().slice(0, 10);
    const safeName = String(selectedStudent.fullName || 'student')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const monthlyRowsHtml = monthlyAttendanceBreakdown
      .map(
        (m) => `
          <tr>
            <td>${escapeHtmlCell(m.monthLabel)}</td>
            <td style="text-align:center;">${m.total}</td>
            <td style="text-align:center;color:#065f46;font-weight:600;">${m.present}</td>
            <td style="text-align:center;color:#991b1b;font-weight:600;">${m.absent}</td>
            <td style="text-align:center;color:#92400e;font-weight:600;">${m.leave}</td>
            <td style="text-align:center;font-weight:700;">${m.percentage}%</td>
          </tr>`
      )
      .join('');

    const yearlyRowsHtml = yearlyAttendanceBreakdown
      .map(
        (y) => `
          <tr>
            <td>${escapeHtmlCell(y.yearLabel)}</td>
            <td style="text-align:center;">${y.total}</td>
            <td style="text-align:center;color:#065f46;font-weight:600;">${y.present}</td>
            <td style="text-align:center;color:#991b1b;font-weight:600;">${y.absent}</td>
            <td style="text-align:center;color:#92400e;font-weight:600;">${y.leave}</td>
            <td style="text-align:center;font-weight:700;">${y.percentage}%</td>
          </tr>`
      )
      .join('');

    const dailyRowsHtml = chronologicalRows
      .map((rec, index) => {
        const dateParts = parseAttendanceDateParts(getRecordRawDate(rec));
        const statusText = rec.status || '';
        const statusColor =
          String(statusText).toLowerCase() === 'present'
            ? '#065f46'
            : String(statusText).toLowerCase() === 'leave'
            ? '#92400e'
            : '#991b1b';

        return `
          <tr>
            <td style="text-align:center;">${index + 1}</td>
            <td style="text-align:center;">${escapeHtmlCell(dateParts.isoDate)}</td>
            <td style="text-align:center;">${escapeHtmlCell(dateParts.displayDate)}</td>
            <td style="text-align:center;">${escapeHtmlCell(dateParts.dayName)}</td>
            <td>${escapeHtmlCell(dateParts.monthLabel)}</td>
            <td style="text-align:center;color:${statusColor};font-weight:700;">${escapeHtmlCell(
          statusText
        )}</td>
            <td>${escapeHtmlCell(rec.programOrClass || selectedStudent.programOrClass || '—')}</td>
            <td>${escapeHtmlCell(rec.wing || selectedStudent.wing || '—')}</td>
            <td>${escapeHtmlCell(rec.source || 'Portal')}</td>
            <td>${escapeHtmlCell(rec.markedByName || '—')}</td>
            <td>${escapeHtmlCell(rec.notes || rec.remarks || '—')}</td>
          </tr>`;
      })
      .join('');

    const excelHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Calibri, Arial, sans-serif; color: #0f172a; margin: 20px; }
    h1 { font-size: 18px; margin: 0 0 4px 0; color: #172554; }
    .sub { font-size: 12px; color: #475569; margin-bottom: 14px; }
    h2 { font-size: 14px; margin: 18px 0 6px 0; color: #1e3a8a; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 12px; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
    th { background-color: #172554; color: #ffffff; font-weight: 700; text-align: left; }
    .info-table td.lbl { background-color: #f1f5f9; font-weight: 700; width: 16%; }
    .info-table td.val { width: 34%; }
    .total-row td { background-color: #f8fafc; font-weight: 700; }
  </style>
</head>
<body>
  <h1>${escapeHtmlCell(COLLEGE_INFO.name || 'Crown College of Sciences')}</h1>
  <div class="sub">Student Attendance Report (Yearly &amp; Monthly Breakdown) &bull; Exported on ${escapeHtmlCell(
    todayIso
  )}</div>

  <table class="info-table">
    <tr>
      <td class="lbl">Student Name</td>
      <td class="val">${escapeHtmlCell(selectedStudent.fullName || '')}</td>
      <td class="lbl">Reg Number</td>
      <td class="val">${escapeHtmlCell(selectedStudent.regNumber || 'N/A')}</td>
    </tr>
    <tr>
      <td class="lbl">Wing</td>
      <td class="val">${escapeHtmlCell(selectedStudent.wing || 'N/A')}</td>
      <td class="lbl">Class / Program</td>
      <td class="val">${escapeHtmlCell(selectedStudent.programOrClass || 'N/A')}</td>
    </tr>
    <tr>
      <td class="lbl">Section / Batch</td>
      <td class="val">${escapeHtmlCell(
        `${selectedStudent.section || '—'} / ${selectedStudent.sessionBatch || '—'}`
      )}</td>
      <td class="lbl">Guardian</td>
      <td class="val">${escapeHtmlCell(
        `${selectedStudent.guardianName || '—'} (${selectedStudent.guardianPhone || 'No Phone'})`
      )}</td>
    </tr>
  </table>

  <h2>Yearly Attendance Summary</h2>
  <table>
    <thead>
      <tr>
        <th>Year</th>
        <th style="text-align:center;">Total Days</th>
        <th style="text-align:center;">Present</th>
        <th style="text-align:center;">Absent</th>
        <th style="text-align:center;">Leave</th>
        <th style="text-align:center;">Attendance %</th>
      </tr>
    </thead>
    <tbody>
      ${yearlyRowsHtml}
      <tr class="total-row">
        <td>Overall Total</td>
        <td style="text-align:center;">${attendanceSummary.total}</td>
        <td style="text-align:center;">${attendanceSummary.present}</td>
        <td style="text-align:center;">${attendanceSummary.absent}</td>
        <td style="text-align:center;">${attendanceSummary.leave}</td>
        <td style="text-align:center;">${attendanceSummary.percentage}%</td>
      </tr>
    </tbody>
  </table>

  <h2>Monthly Attendance Breakdown</h2>
  <table>
    <thead>
      <tr>
        <th>Month</th>
        <th style="text-align:center;">Total Days</th>
        <th style="text-align:center;">Present</th>
        <th style="text-align:center;">Absent</th>
        <th style="text-align:center;">Leave</th>
        <th style="text-align:center;">Attendance %</th>
      </tr>
    </thead>
    <tbody>
      ${monthlyRowsHtml}
      <tr class="total-row">
        <td>All Months Total</td>
        <td style="text-align:center;">${attendanceSummary.total}</td>
        <td style="text-align:center;">${attendanceSummary.present}</td>
        <td style="text-align:center;">${attendanceSummary.absent}</td>
        <td style="text-align:center;">${attendanceSummary.leave}</td>
        <td style="text-align:center;">${attendanceSummary.percentage}%</td>
      </tr>
    </tbody>
  </table>

  <h2>Daily Attendance Log (${chronologicalRows.length} Records)</h2>
  <table>
    <thead>
      <tr>
        <th style="text-align:center;">S.No</th>
        <th style="text-align:center;">Date (YYYY-MM-DD)</th>
        <th style="text-align:center;">Formatted Date</th>
        <th style="text-align:center;">Day</th>
        <th>Month</th>
        <th style="text-align:center;">Status</th>
        <th>Class / Program</th>
        <th>Wing</th>
        <th>Source</th>
        <th>Marked By</th>
        <th>Remarks</th>
      </tr>
    </thead>
    <tbody>
      ${dailyRowsHtml}
    </tbody>
  </table>
</body>
</html>`;

    triggerFileDownload(
      `attendance-${safeName || 'student'}-${todayIso}.xls`,
      `\uFEFF${excelHtml}`,
      'application/vnd.ms-excel;charset=utf-8;'
    );
  }

  function handleDownloadStudentAttendanceCsv() {
    if (!selectedStudent) {
      setBanner({
        type: 'error',
        text: 'Please select a student first before downloading attendance CSV.',
      });
      return;
    }
    if (studentAttendance.length === 0) {
      setBanner({
        type: 'error',
        text: `No attendance records found for ${selectedStudent.fullName}.`,
      });
      return;
    }

    const chronologicalRows = getSortedChronologicalAttendance();
    const todayIso = new Date().toISOString().slice(0, 10);

    const rows = [
      [COLLEGE_INFO.name || 'Crown College of Sciences', 'Student Attendance Report'],
      [
        'Student Name',
        selectedStudent.fullName || '',
        'Reg Number',
        selectedStudent.regNumber || 'N/A',
        'Class / Program',
        selectedStudent.programOrClass || 'N/A',
        'Exported On',
        todayIso,
      ],
      [],
      ['YEARLY ATTENDANCE SUMMARY'],
      ['Year', 'Total Days', 'Present', 'Absent', 'Leave', 'Attendance %'],
      ...yearlyAttendanceBreakdown.map((y) => [
        y.yearLabel,
        y.total,
        y.present,
        y.absent,
        y.leave,
        `${y.percentage}%`,
      ]),
      [
        'Overall Total',
        attendanceSummary.total,
        attendanceSummary.present,
        attendanceSummary.absent,
        attendanceSummary.leave,
        `${attendanceSummary.percentage}%`,
      ],
      [],
      ['MONTHLY ATTENDANCE BREAKDOWN'],
      ['Month', 'Total Days', 'Present', 'Absent', 'Leave', 'Attendance %'],
      ...monthlyAttendanceBreakdown.map((m) => [
        m.monthLabel,
        m.total,
        m.present,
        m.absent,
        m.leave,
        `${m.percentage}%`,
      ]),
      [],
      ['DAILY ATTENDANCE LOG'],
      [
        'S.No',
        'Date (YYYY-MM-DD)',
        'Formatted Date',
        'Day',
        'Month',
        'Reg Number',
        'Student Name',
        'Status',
        'Class / Program',
        'Wing',
        'Source',
        'Marked By',
        'Remarks',
      ],
      ...chronologicalRows.map((rec, index) => {
        const dateParts = parseAttendanceDateParts(getRecordRawDate(rec));
        return [
          index + 1,
          dateParts.isoDate,
          dateParts.displayDate,
          dateParts.dayName,
          dateParts.monthLabel,
          rec.identifierCode || rec.regNumber || selectedStudent.regNumber || '',
          selectedStudent.fullName || rec.fullName || '',
          rec.status || '',
          rec.programOrClass || selectedStudent.programOrClass || '',
          rec.wing || selectedStudent.wing || '',
          rec.source || 'Portal',
          rec.markedByName || '',
          rec.notes || rec.remarks || '',
        ];
      }),
    ];

    const safeName = String(selectedStudent.fullName || 'student')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const csvContent = rows
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    triggerFileDownload(
      `attendance-${safeName || 'student'}-${todayIso}.csv`,
      `\uFEFF${csvContent}`,
      'text/csv;charset=utf-8;'
    );
  }

  function handleSendAttendanceToGuardian(e) {
    e.preventDefault();
    if (!selectedStudent || !attendanceShare) return;
    setWhatsappShare(attendanceShare);
    setCopied(false);
    setBanner({
      type: 'success',
      text: `Complete attendance report prepared for ${selectedStudent.fullName}'s guardian.`,
    });
    if (attendanceShare.whatsappUrl && autoOpenWhatsApp) {
      window.open(attendanceShare.whatsappUrl, '_blank', 'noopener,noreferrer');
    }
  }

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
          onSubmit={isAttendanceMode ? handleSendAttendanceToGuardian : handleAddRecord}
          className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              {isAttendanceMode ? (
                <CalendarCheck2 size={18} className="text-blue-950" />
              ) : (
                <PlusCircle size={18} className="text-blue-950" />
              )}
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  {isAttendanceMode
                    ? 'Student Complete Attendance Record (Excel Download & Guardian WhatsApp)'
                    : 'Record Student Performance (Homework, Assignment, Test)'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isAttendanceMode
                    ? "View the selected student's monthly & yearly attendance, download Excel, or send summary to guardian's WhatsApp."
                    : "Saved entries appear here and are sent to the guardian's WhatsApp."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAttendanceMode && (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadStudentAttendanceExcel}
                    disabled={!selectedStudent || studentAttendance.length === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <FileSpreadsheet size={14} />
                    <span>Download Excel ({studentAttendance.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadStudentAttendanceCsv}
                    disabled={!selectedStudent || studentAttendance.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Download size={14} />
                    <span>CSV</span>
                  </button>
                </>
              )}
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
                <option value="Attendance">Attendance</option>
              </select>
            </div>

            {!isAttendanceMode && (
              <>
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
              </>
            )}

            {isAttendanceMode && (
              <div className="sm:col-span-2 flex flex-col justify-end">
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">
                      {selectedStudent ? selectedStudent.fullName : 'No Student Selected'}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Reg #: {selectedStudent?.regNumber || '—'} •{' '}
                      {selectedStudent?.programOrClass || selectedStudent?.wing || '—'} • Guardian:{' '}
                      {selectedStudent?.guardianName || selectedStudent?.guardian?.name || '—'} (
                      {selectedStudent?.guardianPhone ||
                        selectedStudent?.guardian?.contactNumber ||
                        'No Phone'}
                      )
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-1 text-xs font-bold">
                    {attendanceSummary.percentage}% Attendance
                  </span>
                </div>
              </div>
            )}
          </div>

          {!isAttendanceMode ? (
            <>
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
            </>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[11px] text-slate-500">Total Days</p>
                  <p className="text-lg font-extrabold text-blue-950">{attendanceSummary.total}</p>
                </div>
                <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-2.5">
                  <p className="text-[11px] text-emerald-700">Present</p>
                  <p className="text-lg font-extrabold text-emerald-800">
                    {attendanceSummary.present}
                  </p>
                </div>
                <div className="rounded-lg bg-rose-50/70 border border-rose-200 p-2.5">
                  <p className="text-[11px] text-rose-700">Absent</p>
                  <p className="text-lg font-extrabold text-rose-800">
                    {attendanceSummary.absent}
                  </p>
                </div>
                <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-2.5">
                  <p className="text-[11px] text-amber-700">Leave</p>
                  <p className="text-lg font-extrabold text-amber-800">
                    {attendanceSummary.leave}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[11px] text-slate-500">Attendance %</p>
                  <p className="text-lg font-extrabold text-blue-950">
                    {attendanceSummary.percentage}%
                  </p>
                </div>
              </div>

              {monthlyAttendanceBreakdown.length > 0 && (
                <div className="border border-slate-200 rounded-xl p-4 space-y-2.5 bg-slate-50/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      Monthly Attendance Summary
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      Included in Excel &amp; CSV export
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs bg-white rounded-lg overflow-hidden">
                      <thead>
                        <tr className="bg-slate-100 border-b text-slate-700">
                          <th className="py-2 px-2.5">Month</th>
                          <th className="py-2 px-2.5 text-center">Total Days</th>
                          <th className="py-2 px-2.5 text-center">Present</th>
                          <th className="py-2 px-2.5 text-center">Absent</th>
                          <th className="py-2 px-2.5 text-center">Leave</th>
                          <th className="py-2 px-2.5 text-center">Monthly %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {monthlyAttendanceBreakdown.map((m) => (
                          <tr key={m.monthKey}>
                            <td className="py-2 px-2.5 font-semibold text-slate-900">
                              {m.monthLabel}
                            </td>
                            <td className="py-2 px-2.5 text-center font-medium">{m.total}</td>
                            <td className="py-2 px-2.5 text-center font-semibold text-emerald-700">
                              {m.present}
                            </td>
                            <td className="py-2 px-2.5 text-center font-semibold text-rose-700">
                              {m.absent}
                            </td>
                            <td className="py-2 px-2.5 text-center font-semibold text-amber-700">
                              {m.leave}
                            </td>
                            <td className="py-2 px-2.5 text-center font-bold text-blue-950">
                              {m.percentage}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Optional Note for Guardian WhatsApp
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. Monthly attendance summary for parent review"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!selectedStudent}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-60"
                  >
                    <MessageSquareShare size={15} />
                    <span>Send Attendance to Guardian WhatsApp</span>
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Complete Attendance Record — {selectedStudent?.fullName || 'Student'} (
                    {studentAttendance.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadStudentAttendanceExcel}
                      disabled={!selectedStudent || studentAttendance.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      <FileSpreadsheet size={13} />
                      <span>Download Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadStudentAttendanceCsv}
                      disabled={!selectedStudent || studentAttendance.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-50"
                    >
                      <Download size={13} />
                      <span>Download CSV</span>
                    </button>
                  </div>
                </div>

                {loadingAttendance ? (
                  <p className="text-xs text-slate-500">Loading student attendance history...</p>
                ) : studentAttendance.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No attendance records found for this student yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 border-b text-slate-700">
                          <th className="py-2 px-2.5">Date</th>
                          <th className="py-2 px-2.5">Day</th>
                          <th className="py-2 px-2.5">Status</th>
                          <th className="py-2 px-2.5">Class / Wing</th>
                          <th className="py-2 px-2.5">Source</th>
                          <th className="py-2 px-2.5">Marked By</th>
                          <th className="py-2 px-2.5">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {studentAttendance.map((att) => {
                          const dateParts = parseAttendanceDateParts(getRecordRawDate(att));
                          return (
                            <tr key={att._id}>
                              <td className="py-2 px-2.5 whitespace-nowrap font-medium">
                                {dateParts.displayDate}{' '}
                                <span className="text-[11px] text-slate-400">
                                  ({dateParts.isoDate})
                                </span>
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap text-slate-600">
                                {dateParts.dayName}
                              </td>
                              <td className="py-2 px-2.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    att.status === 'Present'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : att.status === 'Leave'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {att.status}
                                </span>
                              </td>
                              <td className="py-2 px-2.5 text-slate-600">
                                {att.programOrClass || att.wing || '—'}
                              </td>
                              <td className="py-2 px-2.5 text-slate-600">{att.source || '—'}</td>
                              <td className="py-2 px-2.5 text-slate-500">
                                {att.markedByName || '—'}
                              </td>
                              <td className="py-2 px-2.5 text-slate-600">{att.notes || '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </form>

        {/* Guardian WhatsApp Report Card */}
        {whatsappShare && (
          <div className="no-print bg-white rounded-xl border-2 border-emerald-700 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-emerald-950">
                  Guardian WhatsApp Report — {whatsappShare.guardianName}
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