import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Printer, Plus, Trash2, Search } from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import axiosClient from '../../api/axiosClient';
import { COLLEGE_INFO } from '../../constants/collegeInfo';
import { ADMIN_NAV } from './AdminDashboard';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function gradeFromPct(pct) {
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  if (pct >= 33) return 'E';
  return 'F';
}

const DEFAULT_SUBJECTS = [
  { subjectName: 'English', subjectCode: 'ENG-101', theoryTotal: 100, theoryObtained: 78, practicalTotal: 0, practicalObtained: 0 },
  { subjectName: 'Urdu', subjectCode: 'URD-102', theoryTotal: 100, theoryObtained: 74, practicalTotal: 0, practicalObtained: 0 },
  { subjectName: 'Mathematics', subjectCode: 'MTH-103', theoryTotal: 100, theoryObtained: 82, practicalTotal: 0, practicalObtained: 0 },
  { subjectName: 'Physics', subjectCode: 'PHY-104', theoryTotal: 85, theoryObtained: 68, practicalTotal: 15, practicalObtained: 13 },
  { subjectName: 'Chemistry', subjectCode: 'CHM-105', theoryTotal: 85, theoryObtained: 66, practicalTotal: 15, practicalObtained: 14 },
  { subjectName: 'Biology / Computer Science', subjectCode: 'BIO/CS-106', theoryTotal: 85, theoryObtained: 72, practicalTotal: 15, practicalObtained: 13 },
  { subjectName: 'Islamiat / Pakistan Studies', subjectCode: 'ISL/PS-107', theoryTotal: 50, theoryObtained: 42, practicalTotal: 0, practicalObtained: 0 },
];

const AdminDmcPage = () => {
  const [students, setStudents] = useState([]);
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [examTitle, setExamTitle] = useState('Annual Examination 2026');
  const [examType, setExamType] = useState('Annual');
  const [sessionYear, setSessionYear] = useState('2026-2027');
  const [issueDate, setIssueDate] = useState(todayStr());
  const [remarks, setRemarks] = useState('Promoted / Qualified as per BISE Swat grading scale.');
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);

  const [records, setRecords] = useState([]);
  const [activeDmc, setActiveDmc] = useState(null);
  const [searchRecord, setSearchRecord] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, recRes] = await Promise.all([
        axiosClient.get('/dmc/students'),
        axiosClient.get('/dmc/records', { params: { search: searchRecord } }),
      ]);
      const stList = stRes.data?.students || [];
      setStudents(stList);
      if (stList.length > 0) {
        setSelectedStudentId((prev) => prev || String(stList[0].studentUserId));
      }
      const dmcs = recRes.data?.records || [];
      setRecords(dmcs);
      if (dmcs.length > 0) {
        setActiveDmc((prev) => prev || dmcs[0]);
      }
    } catch (err) {
      console.error('Load DMC data error:', err);
    } finally {
      setLoading(false);
    }
  }, [searchRecord]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredStudents = useMemo(() => {
    if (!studentQuery.trim()) return students;
    const q = studentQuery.trim().toLowerCase();
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.regNumber.toLowerCase().includes(q) ||
        s.programOrClass.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  const selectedStudent = useMemo(
    () => students.find((s) => String(s.studentUserId) === String(selectedStudentId)) || null,
    [students, selectedStudentId]
  );

  const computedPreview = useMemo(() => {
    let maxSum = 0;
    let obtSum = 0;
    let fails = 0;
    const rows = subjects.map((s) => {
      const tTot = Math.max(0, Number(s.theoryTotal) || 0);
      const tObt = Math.min(tTot, Math.max(0, Number(s.theoryObtained) || 0));
      const pTot = Math.max(0, Number(s.practicalTotal) || 0);
      const pObt = Math.min(pTot, Math.max(0, Number(s.practicalObtained) || 0));
      const total = tTot + pTot;
      const obtained = tObt + pObt;
      const pct = total > 0 ? Number(((obtained / total) * 100).toFixed(1)) : 0;
      const passed = total === 0 || obtained >= total * 0.33;
      if (!passed) fails += 1;
      maxSum += total;
      obtSum += obtained;
      return {
        ...s,
        theoryTotal: tTot,
        theoryObtained: tObt,
        practicalTotal: pTot,
        practicalObtained: pObt,
        totalMarks: total,
        obtainedMarks: obtained,
        percentage: pct,
        grade: passed ? gradeFromPct(pct) : 'F',
        status: passed ? 'PASS' : 'FAIL',
      };
    });
    const overallPct = maxSum > 0 ? Number(((obtSum / maxSum) * 100).toFixed(2)) : 0;
    const resultStatus = fails === 0 ? 'PASS' : fails <= 2 ? 'SUPPLY' : 'FAIL';
    return {
      rows,
      totalMaxMarks: maxSum,
      totalObtainedMarks: obtSum,
      percentage: overallPct,
      overallGrade: resultStatus === 'PASS' ? gradeFromPct(overallPct) : 'F',
      resultStatus,
    };
  }, [subjects]);

  function handleSubjectChange(idx, field, value) {
    setSubjects((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  }

  function addSubjectRow() {
    setSubjects((prev) => [
      ...prev,
      {
        subjectName: '',
        subjectCode: '',
        theoryTotal: 100,
        theoryObtained: 0,
        practicalTotal: 0,
        practicalObtained: 0,
      },
    ]);
  }

  function removeSubjectRow(idx) {
    setSubjects((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  async function handleGenerateDmc(e) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await axiosClient.post('/dmc/records', {
        studentUserId: selectedStudentId,
        rollNumber,
        examTitle,
        examType,
        sessionYear,
        issueDate,
        subjects,
        remarks,
      });
      setBanner({ type: 'success', text: res.data?.message || 'DMC generated.' });
      if (res.data?.record) {
        setActiveDmc(res.data.record);
      }
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to generate DMC.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDmc(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/dmc/records/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'DMC deleted.' });
      if (activeDmc?._id === id) setActiveDmc(null);
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete DMC.',
      });
    }
  }

  const dmcToRender = activeDmc || {
    serialNumber: 'PREVIEW-BISE-SWAT',
    boardPattern: 'BISE Swat Pattern',
    studentName: selectedStudent?.fullName || 'Sample Student',
    fatherName: selectedStudent?.fatherName || 'Father Name',
    regNumber: selectedStudent?.regNumber || 'CCS-1001',
    rollNumber: rollNumber || selectedStudent?.rollNumber || '100001',
    wing: selectedStudent?.wing || 'School Wing (Nursery - 10th)',
    programOrClass: selectedStudent?.programOrClass || 'Class 10th (Matric Part-II)',
    section: selectedStudent?.section || 'A',
    sessionBatch: sessionYear || selectedStudent?.sessionBatch || '2026-2027',
    examTitle,
    examType,
    sessionYear,
    issueDate,
    subjects: computedPreview.rows,
    totalMaxMarks: computedPreview.totalMaxMarks,
    totalObtainedMarks: computedPreview.totalObtainedMarks,
    percentage: computedPreview.percentage,
    overallGrade: computedPreview.overallGrade,
    resultStatus: computedPreview.resultStatus,
    remarks,
  };

  return (
    <PortalLayout title="Admin — BISE Swat DMC Generation" navItems={ADMIN_NAV}>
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

        {/* DMC Builder Form */}
        <form
          onSubmit={handleGenerateDmc}
          className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Award size={19} className="text-blue-950" />
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Detailed Marks Certificate (DMC) — BISE Swat Pattern
                </h2>
                <p className="text-xs text-slate-500">
                  Enter theory/practical marks to compute grades, percentage, and Swat Board style DMC.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              <Printer size={15} />
              <span>Print Current DMC</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Filter Student (Name / Reg # / Class)
              </label>
              <input
                type="text"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Type name or Reg #..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Enrolled Student ({filteredStudents.length})
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              >
                {filteredStudents.map((st) => (
                  <option key={st.studentUserId} value={st.studentUserId}>
                    {st.regNumber} — {st.fullName} ({st.programOrClass}
                    {st.section ? ` • ${st.section}` : ''})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Board Roll #
              </label>
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 204512"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Examination Title *
              </label>
              <input
                type="text"
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g. SSC Annual Examination 2026"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Exam Type
              </label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              >
                <option value="Annual">Annual</option>
                <option value="Supplementary / Supply">Supplementary / Supply</option>
                <option value="Mid-Term / Term">Mid-Term / Term</option>
                <option value="Test Series">Test Series</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Issue Date
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          {/* Subject Marks Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Subject-Wise Marks (Theory + Practical)
              </span>
              <button
                type="button"
                onClick={addSubjectRow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus size={14} /> Add Subject
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b text-slate-700">
                    <th className="py-2 px-2">Subject</th>
                    <th className="py-2 px-2">Code</th>
                    <th className="py-2 px-2">Th. Max</th>
                    <th className="py-2 px-2">Th. Obt</th>
                    <th className="py-2 px-2">Pr. Max</th>
                    <th className="py-2 px-2">Pr. Obt</th>
                    <th className="py-2 px-2">Total</th>
                    <th className="py-2 px-2">Grade</th>
                    <th className="py-2 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {computedPreview.rows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={row.subjectName}
                          onChange={(e) => handleSubjectChange(idx, 'subjectName', e.target.value)}
                          placeholder="Subject name"
                          className="w-40 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={row.subjectCode}
                          onChange={(e) => handleSubjectChange(idx, 'subjectCode', e.target.value)}
                          placeholder="Code"
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          min="0"
                          value={row.theoryTotal}
                          onChange={(e) => handleSubjectChange(idx, 'theoryTotal', e.target.value)}
                          className="w-16 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          min="0"
                          value={row.theoryObtained}
                          onChange={(e) => handleSubjectChange(idx, 'theoryObtained', e.target.value)}
                          className="w-16 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          min="0"
                          value={row.practicalTotal}
                          onChange={(e) => handleSubjectChange(idx, 'practicalTotal', e.target.value)}
                          className="w-16 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          min="0"
                          value={row.practicalObtained}
                          onChange={(e) =>
                            handleSubjectChange(idx, 'practicalObtained', e.target.value)
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 px-2 font-bold text-slate-900">
                        {row.obtainedMarks}/{row.totalMarks}
                      </td>
                      <td className="py-1.5 px-2 font-bold text-blue-950">{row.grade}</td>
                      <td className="py-1.5 px-1.5">
                        <button
                          type="button"
                          onClick={() => removeSubjectRow(idx)}
                          disabled={subjects.length === 1}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Remarks on DMC"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={saving || students.length === 0}
              className="rounded-lg bg-blue-950 hover:bg-blue-900 text-white px-5 py-2 text-xs sm:text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving DMC...' : 'Save & Generate DMC'}
            </button>
          </div>
        </form>

        {/* Printable BISE Swat DMC Sheet */}
        <div className="bg-white rounded-xl border-2 border-blue-950 p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b-2 border-blue-950 pb-4">
            <img
              src={COLLEGE_INFO.logoPath}
              alt="Crown College of Sciences Logo"
              className="w-16 h-16 rounded-full border border-slate-300 bg-white p-1 object-contain shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="text-center flex-1">
              <h3 className="text-lg sm:text-xl font-extrabold text-blue-950 uppercase tracking-wide">
                {COLLEGE_INFO.name}
              </h3>
              <p className="text-xs text-slate-600">{COLLEGE_INFO.address}</p>
              <p className="mt-1 inline-block rounded bg-blue-950 text-white px-3 py-0.5 text-xs font-bold uppercase tracking-wider">
                Detailed Marks Certificate (DMC) • {dmcToRender.boardPattern || 'BISE Swat Pattern'}
              </p>
            </div>
            <div className="text-right text-xs text-slate-700 shrink-0">
              <p className="font-bold">Serial #: {dmcToRender.serialNumber}</p>
              <p>Date: {dmcToRender.issueDate}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
            <div>
              <span className="text-slate-500">Student Name:</span>{' '}
              <span className="font-bold text-slate-900">{dmcToRender.studentName}</span>
            </div>
            <div>
              <span className="text-slate-500">Father Name:</span>{' '}
              <span className="font-bold text-slate-900">{dmcToRender.fatherName || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500">Reg #:</span>{' '}
              <span className="font-mono font-bold text-slate-900">{dmcToRender.regNumber}</span>
            </div>
            <div>
              <span className="text-slate-500">Roll #:</span>{' '}
              <span className="font-mono font-bold text-slate-900">
                {dmcToRender.rollNumber || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Class / Program:</span>{' '}
              <span className="font-semibold text-slate-900">{dmcToRender.programOrClass}</span>
            </div>
            <div>
              <span className="text-slate-500">Examination:</span>{' '}
              <span className="font-semibold text-slate-900">{dmcToRender.examTitle}</span>
            </div>
            <div>
              <span className="text-slate-500">Session:</span>{' '}
              <span className="font-semibold text-slate-900">
                {dmcToRender.sessionYear || dmcToRender.sessionBatch || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Result Status:</span>{' '}
              <span className="font-extrabold text-blue-950">{dmcToRender.resultStatus}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-blue-950 text-white">
                  <th className="border border-slate-300 py-2 px-2.5">Subject</th>
                  <th className="border border-slate-300 py-2 px-2.5">Code</th>
                  <th className="border border-slate-300 py-2 px-2.5">Theory</th>
                  <th className="border border-slate-300 py-2 px-2.5">Practical</th>
                  <th className="border border-slate-300 py-2 px-2.5">Total Marks</th>
                  <th className="border border-slate-300 py-2 px-2.5">Obtained</th>
                  <th className="border border-slate-300 py-2 px-2.5">%</th>
                  <th className="border border-slate-300 py-2 px-2.5">Grade</th>
                </tr>
              </thead>
              <tbody>
                {(dmcToRender.subjects || []).map((sub, i) => (
                  <tr key={i} className="even:bg-slate-50">
                    <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                      {sub.subjectName}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2.5 font-mono">
                      {sub.subjectCode || '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2.5">
                      {sub.theoryObtained}/{sub.theoryTotal}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2.5">
                      {sub.practicalTotal > 0
                        ? `${sub.practicalObtained}/${sub.practicalTotal}`
                        : '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                      {sub.totalMarks}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2.5 font-bold text-blue-950">
                      {sub.obtainedMarks}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2.5">{sub.percentage}%</td>
                    <td className="border border-slate-300 py-1.5 px-2.5 font-bold">{sub.grade}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold text-slate-900">
                  <td colSpan="4" className="border border-slate-300 py-2 px-2.5 text-right">
                    Grand Total / Overall Standing:
                  </td>
                  <td className="border border-slate-300 py-2 px-2.5">
                    {dmcToRender.totalMaxMarks}
                  </td>
                  <td className="border border-slate-300 py-2 px-2.5 text-blue-950">
                    {dmcToRender.totalObtainedMarks}
                  </td>
                  <td className="border border-slate-300 py-2 px-2.5">{dmcToRender.percentage}%</td>
                  <td className="border border-slate-300 py-2 px-2.5">
                    {dmcToRender.overallGrade} ({dmcToRender.resultStatus})
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-6 pt-6 text-xs text-slate-700">
            <div>
              <p className="font-semibold">Remarks:</p>
              <p className="text-slate-600">{dmcToRender.remarks || '—'}</p>
            </div>
            <div className="flex gap-10">
              <div className="border-t border-slate-500 pt-1 text-center w-36">
                Controller of Exams
              </div>
              <div className="border-t border-slate-500 pt-1 text-center w-36">
                Principal / Director
              </div>
            </div>
          </div>
        </div>

        {/* Saved DMCs Archive */}
        <div className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Saved DMC Records ({records.length})
            </h3>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchRecord}
                onChange={(e) => setSearchRecord(e.target.value)}
                placeholder="Search student, Reg #, exam..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-4">Loading DMCs...</p>
          ) : records.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No saved DMCs yet.</p>
          ) : (
            <div className="divide-y text-xs">
              {records.map((rec) => (
                <div
                  key={rec._id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {rec.studentName}{' '}
                      <span className="font-mono text-slate-500">({rec.regNumber})</span> •{' '}
                      <span className="text-blue-900">{rec.examTitle}</span>
                    </p>
                    <p className="text-slate-500">
                      {rec.serialNumber} • Marks: {rec.totalObtainedMarks}/{rec.totalMaxMarks} (
                      {rec.percentage}%) • Grade: {rec.overallGrade} ({rec.resultStatus})
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveDmc(rec)}
                      className="rounded-md bg-blue-950 text-white px-3 py-1 font-semibold"
                    >
                      View / Print
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDmc(rec._id)}
                      className="rounded-md border border-rose-200 bg-rose-50 text-rose-700 px-2.5 py-1 font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
};

export default AdminDmcPage;