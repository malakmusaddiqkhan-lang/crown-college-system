import React, { useEffect, useMemo, useRef, useState } from 'react';
import BarcodeCardModal from './BarcodeCardModal';
import axiosClient from '../api/axiosClient';
import { COLLEGE_INFO } from '../constants/collegeInfo';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function monthFromDateStr(dateVal) {
  const match = String(dateVal || '').match(/^(\d{4}-\d{2})/);
  return match ? match[1] : todayStr().slice(0, 7);
}

function getMonthDates(monthStr) {
  const match = String(monthStr || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return [];
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const list = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayStr = String(day).padStart(2, '0');
    list.push({
      isoDate: `${match[1]}-${match[2]}-${dayStr}`,
      dayNum: dayStr,
    });
  }
  return list;
}


function formatMonthTitle(monthStr) {
  const match = String(monthStr || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthStr || 'Selected Month';
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 15));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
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

function triggerCsvDownload(filename, headers, rows) {
  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');

  triggerFileDownload(filename, `\uFEFF${csvContent}`, 'text/csv;charset=utf-8;');
}

function normalizeIsoDate(rawValue) {
  const raw = String(rawValue || '').trim();
  if (!raw) return '';
  const ymd = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (ymd) return ymd[1];
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
  }
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return raw;
}

function statusCode(rawStatus) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s === 'present' || s === 'p') return 'P';
  if (s === 'absent' || s === 'a') return 'A';
  if (s === 'leave' || s === 'l') return 'L';
  return '';
}

function simplifyClassForCompare(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/part[-\s]*ii(?![a-z])/gi, 'part2')
    .replace(/part[-\s]*i(?![a-z])/gi, 'part1')
    .replace(/(\d+)(st|nd|rd|th)/gi, '$1')
    .replace(/[^a-z0-9]/g, '');
}

function classesMatch(a, b) {
  const sa = simplifyClassForCompare(a);
  const sb = simplifyClassForCompare(b);
  if (!sa || !sb) return false;
  return sa === sb || sa.includes(sb) || sb.includes(sa);
}

function getStudentClassName(item) {
  return String(
    item?.programOrClass ||
      item?.className ||
      item?.course ||
      item?.program ||
      item?.studentProfile?.programOrClass ||
      item?.profile?.programOrClass ||
      item?.wing ||
      ''
  ).trim();
}

function extractIdString(val) {
  if (!val) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val).trim();
  if (typeof val === 'object') {
    return String(val._id || val.id || val.$oid || '').trim();
  }
  return '';
}

function getStudentIdentifier(item) {
  const uObj = typeof item?.user === 'object' && item.user !== null ? item.user : null;
  const uIdObj = typeof item?.userId === 'object' && item.userId !== null ? item.userId : null;

  return String(
    item?.officeUse?.regNumber ||
      item?.studentProfile?.officeUse?.regNumber ||
      item?.regNumber ||
      item?.registrationNumber ||
      item?.rollNumber ||
      item?.identifierCode ||
      item?.code ||
      uObj?.username ||
      uIdObj?.username ||
      item?.username ||
      ''
  ).trim();
}

function getAllStudentUserIds(item) {
  const ids = [
    extractIdString(item?.user),
    extractIdString(item?.userId),
    extractIdString(item?.studentId),
    extractIdString(item?.profileId),
    extractIdString(item?.studentProfile?.user),
    extractIdString(item?.studentProfile?._id),
    extractIdString(item?._id),
  ].filter(Boolean);

  return Array.from(new Set(ids));
}

function normalizePersonName(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export default function AdminAttendancePanel({ students = [], staff = [] }) {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [exportClass, setExportClass] = useState('');
  const [exportMonth, setExportMonth] = useState(monthFromDateStr(todayStr()));
  const [exportingExcel, setExportingExcel] = useState(false);

  const [barcodeInput, setBarcodeInput] = useState('');
  const [scanNotes, setScanNotes] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [manualRoleFilter, setManualRoleFilter] = useState('all');
  const [manualSearch, setManualSearch] = useState('');
  const [manualUserId, setManualUserId] = useState('');
  const [manualStatus, setManualStatus] = useState('Present');
  const [manualNotes, setManualNotes] = useState('');

  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [filterRole, setFilterRole] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSearch, setFilterSearch] = useState('');

  const [cardPerson, setCardPerson] = useState(null);
  const scanInputRef = useRef(null);

  useEffect(() => {
    const nextMonth = monthFromDateStr(selectedDate);
    if (nextMonth) {
      setExportMonth(nextMonth);
    }
  }, [selectedDate]);

  const availableClasses = useMemo(() => {
    const set = new Set();
    for (const s of students) {
      const cls = getStudentClassName(s);
      if (cls) set.add(cls);
    }
    for (const r of records) {
      if (String(r.role || '').toLowerCase() === 'student') {
        const cls = getStudentClassName(r);
        if (cls) set.add(cls);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students, records]);

  useEffect(() => {
    if (availableClasses.length > 0 && !exportClass) {
      setExportClass(availableClasses[0]);
    }
  }, [availableClasses, exportClass]);

  const studentLookupByUserId = useMemo(() => {
    const map = new Map();
    students.forEach((s) => {
      const ids = getAllStudentUserIds(s);
      ids.forEach((id) => map.set(id, s));
      const regCode = getStudentIdentifier(s).toLowerCase();
      if (regCode) {
        map.set(`code:${regCode}`, s);
      }
    });
    return map;
  }, [students]);

  const selectablePeople = useMemo(() => {
    const mappedStudents = students.map((s) => {
      const uObj = typeof s.user === 'object' && s.user !== null ? s.user : null;
      const uIdObj = typeof s.userId === 'object' && s.userId !== null ? s.userId : null;
      const resolvedUserId =
        extractIdString(s.user) ||
        extractIdString(s.userId) ||
        extractIdString(s._id);
      const resolvedName =
        s.studentName || uObj?.fullName || uIdObj?.fullName || s.fullName || 'Student';
      const resolvedCode = getStudentIdentifier(s);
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
      const resolvedUserId =
        extractIdString(st.user) ||
        extractIdString(st.userId) ||
        extractIdString(st._id);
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
    const recIds = getAllStudentUserIds(rec);
    for (const id of recIds) {
      if (studentLookupByUserId.has(id)) {
        return studentLookupByUserId.get(id);
      }
    }
    const codeKey = getStudentIdentifier(rec).toLowerCase();
    if (codeKey && studentLookupByUserId.has(`code:${codeKey}`)) {
      return studentLookupByUserId.get(`code:${codeKey}`);
    }
    return null;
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

      const matchedStudent = studentLookupByUserId.get(`code:${code.toLowerCase()}`);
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

   async function handleDownloadStudentExcel() {
    const targetMonth = /^\d{4}-\d{2}$/.test(String(exportMonth || '').trim())
      ? String(exportMonth).trim()
      : monthFromDateStr(selectedDate);
    const targetClass = String(exportClass || '').trim();

    if (!targetClass) {
      setFeedback({
        type: 'error',
        text: 'Please select a specific class / program before downloading the monthly attendance Excel sheet.',
      });
      return;
    }


    setExportingExcel(true);
    setFeedback(null);

    try {
      const monthParams = new URLSearchParams({
        month: targetMonth,
        role: 'student',
      });
      const res = await axiosClient.get(`/attendance?${monthParams.toString()}`);
      const allMonthRecords = (res.data?.records || []).filter(
        (r) => String(r.role || '').toLowerCase() === 'student'
      );

      const monthStudentRecords = allMonthRecords.filter(
        (r) => normalizeIsoDate(r.attendanceDate).slice(0, 7) === targetMonth
      );

      const classRecords = monthStudentRecords.filter((rec) => {
        const profile = resolveStudentProfile(rec);
        const recClass = getStudentClassName(rec) || getStudentClassName(profile);
        return classesMatch(recClass, targetClass);
      });

      const studentRosterMap = new Map();

      for (const s of students) {
        const sClass = getStudentClassName(s);
        if (!classesMatch(sClass, targetClass)) continue;

        const allIds = getAllStudentUserIds(s);
        const reg = getStudentIdentifier(s);
        const name = s.studentName || s.fullName || 'Student';
        const primaryId = allIds[0] || '';
        const key = primaryId
          ? `uid:${primaryId}`
          : `reg:${reg.toLowerCase() || normalizePersonName(name)}`;

        if (!studentRosterMap.has(key)) {
          studentRosterMap.set(key, {
            key,
            allIds,
            regNumber: reg || '—',
            studentName: name,
            fatherName: s.fatherName || '—',
            programOrClass: s.programOrClass || sClass,
            section: s.section || '—',
            wing: s.wing || '—',
          });
        }
      }

      const classStudents = Array.from(studentRosterMap.values()).sort(
        (a, b) =>
          String(a.regNumber).localeCompare(String(b.regNumber), undefined, { numeric: true }) ||
          String(a.studentName).localeCompare(String(b.studentName))
      );

      const monthDays = getMonthDates(targetMonth);
      const attendanceGrid = new Map();
      for (const st of classStudents) {
        attendanceGrid.set(st.key, new Map());
      }

      let matchedMarksCount = 0;

      for (const rec of classRecords) {
        const isoDt = normalizeIsoDate(rec.attendanceDate);
        if (!isoDt) continue;
        const code = statusCode(rec.status);
        if (!code) continue;

        const recIds = getAllStudentUserIds(rec);
        const reg = getStudentIdentifier(rec).toLowerCase();
        const recNameNorm = normalizePersonName(rec.fullName);

        let targetStudent = classStudents.find(
          (st) =>
            recIds.some((id) => st.allIds.includes(id)) ||
            (reg && st.regNumber !== '—' && st.regNumber.toLowerCase() === reg) ||
            (recNameNorm && normalizePersonName(st.studentName) === recNameNorm)
        );

        // If record belongs to this class & month but wasn't in the students prop, add a row for it
        if (!targetStudent) {
          const newKey = recIds[0]
            ? `uid:${recIds[0]}`
            : `rec:${reg || recNameNorm || Math.random().toString(36).slice(2, 8)}`;
          targetStudent = {
            key: newKey,
            allIds: recIds,
            regNumber: getStudentIdentifier(rec) || '—',
            studentName: String(rec.fullName || 'Student').trim(),
            fatherName: '—',
            programOrClass: rec.programOrClass || targetClass,
            section: rec.section || '—',
            wing: rec.wing || '—',
          };
          classStudents.push(targetStudent);
          attendanceGrid.set(targetStudent.key, new Map());
        } else if (recIds.length > 0) {
          targetStudent.allIds = Array.from(new Set([...targetStudent.allIds, ...recIds]));
        }

        attendanceGrid.get(targetStudent.key).set(isoDt, code);
        matchedMarksCount += 1;
      }

      if (classStudents.length === 0) {
        setFeedback({
          type: 'error',
          text: `No students or attendance records found for class "${targetClass}" in ${formatMonthTitle(targetMonth)}.`,
        });
        return;
      }

      const dayHeadersHtml = monthDays
        .map(
          (d) =>
            `<th style="text-align:center;min-width:28px;" title="${escapeHtmlCell(d.isoDate)}">${d.dayNum}</th>`
        )
        .join('');

      let totalPresentAll = 0;
      let totalAbsentAll = 0;
      let totalLeaveAll = 0;
      let totalMarkedAll = 0;

      const dayPresentCounts = new Array(monthDays.length).fill(0);
      const dayAbsentCounts = new Array(monthDays.length).fill(0);

      const matrixRowsHtml = classStudents
        .map((st, idx) => {
          const dayMap = attendanceGrid.get(st.key) || new Map();
          let pCount = 0;
          let aCount = 0;
          let lCount = 0;

          const dayCellsHtml = monthDays
            .map((d, dIdx) => {
              const mark = dayMap.get(d.isoDate) || '';
              if (mark === 'P') {
                pCount += 1;
                dayPresentCounts[dIdx] += 1;
                return `<td style="text-align:center;background:#dcfce7;color:#065f46;font-weight:700;">P</td>`;
              }
              if (mark === 'A') {
                aCount += 1;
                dayAbsentCounts[dIdx] += 1;
                return `<td style="text-align:center;background:#fee2e2;color:#991b1b;font-weight:700;">A</td>`;
              }
              if (mark === 'L') {
                lCount += 1;
                return `<td style="text-align:center;background:#fef3c7;color:#92400e;font-weight:700;">L</td>`;
              }
              return `<td style="text-align:center;color:#94a3b8;">—</td>`;
            })
            .join('');

          const markedDays = pCount + aCount + lCount;
          const pct = markedDays > 0 ? ((pCount / markedDays) * 100).toFixed(1) : '0.0';

          totalPresentAll += pCount;
          totalAbsentAll += aCount;
          totalLeaveAll += lCount;
          totalMarkedAll += markedDays;

          return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td style="font-family:Consolas,monospace;white-space:nowrap;">${escapeHtmlCell(
                st.regNumber
              )}</td>
              <td style="font-weight:600;white-space:nowrap;">${escapeHtmlCell(
                st.studentName
              )}</td>
              <td style="white-space:nowrap;">${escapeHtmlCell(st.fatherName)}</td>
              <td style="text-align:center;white-space:nowrap;">${escapeHtmlCell(st.section)}</td>
              ${dayCellsHtml}
              <td style="text-align:center;color:#065f46;font-weight:700;">${pCount}</td>
              <td style="text-align:center;color:#991b1b;font-weight:700;">${aCount}</td>
              <td style="text-align:center;color:#92400e;font-weight:700;">${lCount}</td>
              <td style="text-align:center;font-weight:700;">${pct}%</td>
            </tr>`;
        })
        .join('');

      const dailySummaryCellsHtml = monthDays
        .map(
          (_, dIdx) =>
            `<td style="text-align:center;font-weight:700;" title="Present / Absent">${dayPresentCounts[dIdx]}/${dayAbsentCounts[dIdx]}</td>`
        )
        .join('');

      const overallPct =
        totalMarkedAll > 0 ? ((totalPresentAll / totalMarkedAll) * 100).toFixed(1) : '0.0';
      const monthTitle = formatMonthTitle(targetMonth);
      const firstDayIso = monthDays[0]?.isoDate || `${targetMonth}-01`;
      const lastDayIso = monthDays[monthDays.length - 1]?.isoDate || `${targetMonth}-31`;

      const excelHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Calibri, Arial, sans-serif; color: #0f172a; margin: 16px; }
    h1 { font-size: 18px; margin: 0 0 4px 0; color: #172554; }
    .sub { font-size: 12px; color: #475569; margin-bottom: 12px; }
    table { border-collapse: collapse; width: 100%; font-size: 10.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
    th { background-color: #172554; color: #ffffff; font-weight: 700; }
    .info-table { margin-bottom: 12px; font-size: 11px; }
    .info-table td.lbl { background-color: #f1f5f9; font-weight: 700; width: 16%; }
    .info-table td.val { width: 34%; }
    .total-row td { background-color: #f8fafc; font-weight: 700; }
    .legend { font-size: 11px; color: #334155; margin-top: 8px; }
  </style>
</head>
<body>
  <h1>${escapeHtmlCell(COLLEGE_INFO?.name || 'Crown College of Sciences')}</h1>
  <div class="sub">Date-to-Date Monthly Student Attendance Register &bull; Exported on ${escapeHtmlCell(
    todayStr()
  )}</div>

  <table class="info-table">
    <tr>
      <td class="lbl">Selected Class</td>
      <td class="val">${escapeHtmlCell(targetClass)}</td>
      <td class="lbl">Attendance Month</td>
      <td class="val">${escapeHtmlCell(`${monthTitle} (${firstDayIso} to ${lastDayIso})`)}</td>
    </tr>
    <tr>
      <td class="lbl">Total Students in Class</td>
      <td class="val">${classStudents.length}</td>
      <td class="lbl">Class Attendance %</td>
      <td class="val">${overallPct}% (P: ${totalPresentAll} | A: ${totalAbsentAll} | L: ${totalLeaveAll})</td>
    </tr>
  </table>

  <table>
    <thead>
      <tr>
        <th style="text-align:center;">S.No</th>
        <th>Reg #</th>
        <th>Student Name</th>
        <th>Father Name</th>
        <th style="text-align:center;">Sec</th>
        ${dayHeadersHtml}
        <th style="text-align:center;">P</th>
        <th style="text-align:center;">A</th>
        <th style="text-align:center;">L</th>
        <th style="text-align:center;">%</th>
      </tr>
    </thead>
    <tbody>
      ${matrixRowsHtml}
      <tr class="total-row">
        <td colspan="5">Daily Present / Absent Count (P/A)</td>
        ${dailySummaryCellsHtml}
        <td style="text-align:center;color:#065f46;">${totalPresentAll}</td>
        <td style="text-align:center;color:#991b1b;">${totalAbsentAll}</td>
        <td style="text-align:center;color:#92400e;">${totalLeaveAll}</td>
        <td style="text-align:center;">${overallPct}%</td>
      </tr>
    </tbody>
  </table>

  <div class="legend">
    <strong>Legend:</strong> <b>P</b> = Present &nbsp;|&nbsp; <b>A</b> = Absent &nbsp;|&nbsp; <b>L</b> = Leave &nbsp;|&nbsp; <b>—</b> = Not Marked
  </div>
</body>
</html>`;

      const safeClassSlug = targetClass.replace(/[^a-zA-Z0-9_-]+/g, '_');
      
      triggerFileDownload(
        `attendance-${safeClassSlug}-${targetMonth}.xls`,
        `\uFEFF${excelHtml}`,
        'application/vnd.ms-excel;charset=utf-8;'
      );

      setFeedback({
        type: 'success',
        text: `Downloaded Excel for ${targetClass} (${monthTitle}) — ${classStudents.length} students, ${matchedMarksCount} attendance marks placed.`,
      });
    } catch (err) {
      console.error('Error exporting class monthly attendance Excel:', err);
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to generate monthly class attendance Excel.',
      });
    } finally {
      setExportingExcel(false);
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
            Barcode scan marks Present instantly • Guardian WhatsApp alerts • Class-wise monthly Excel &amp; CSV exports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-700">Attendance Date:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
          />

          <label className="text-xs font-semibold text-slate-700">Class:</label>
          <select
            value={exportClass}
            onChange={(e) => setExportClass(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 bg-white"
          >
            {availableClasses.length === 0 ? (
              <option value="">No Classes</option>
            ) : (
              availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))
            )}
          </select>

          <label className="text-xs font-semibold text-slate-700">Month:</label>
          <input
            type="month"
            value={exportMonth}
            onChange={(e) => setExportMonth(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
          />

          <button
            type="button"
            disabled={exportingExcel || !exportClass}
            onClick={handleDownloadStudentExcel}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            {exportingExcel
              ? 'Preparing Excel...'
              : `Download Class Excel (${studentCountInLog})`}
          </button>

          <button
            type="button"
            onClick={handleDownloadStudentCsv}
            className="rounded-lg border border-emerald-700 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            CSV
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
