import React, { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function TeacherAttendanceSection() {
  const [classesInfo, setClassesInfo] = useState({
    assignedWing: '',
    assignedClasses: [],
    assignedSubjects: [],
    classesWithCounts: [],
  });
  const [selectedClass, setSelectedClass] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(todayStr());
  const [students, setStudents] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    async function loadAssignedClasses() {
      setLoadingClasses(true);
      try {
        const res = await axiosClient.get('/attendance/teacher/classes');
        const data = res.data || {};
        setClassesInfo(data);
        if (Array.isArray(data.assignedClasses) && data.assignedClasses.length > 0) {
          setSelectedClass((prev) => prev || data.assignedClasses[0]);
        }
      } catch (err) {
        console.error('Error loading assigned classes:', err);
      } finally {
        setLoadingClasses(false);
      }
    }
    loadAssignedClasses();
  }, []);

  useEffect(() => {
    if (!selectedClass) {
      setStudents([]);
      return;
    }
    async function loadClassStudents() {
      setLoadingStudents(true);
      setMessage(null);
      try {
        const params = new URLSearchParams({
          className: selectedClass,
          date: attendanceDate,
        });
        const res = await axiosClient.get(
          `/attendance/teacher/class-students?${params.toString()}`
        );
        setStudents(res.data?.students || []);
      } catch (err) {
        console.error('Error loading class students:', err);
      } finally {
        setLoadingStudents(false);
      }
    }
    loadClassStudents();
  }, [selectedClass, attendanceDate]);

  function updateStudentStatus(userId, status) {
    setStudents((prev) =>
      prev.map((st) => (String(st.userId) === String(userId) ? { ...st, status } : st))
    );
  }

  function markAll(status) {
    setStudents((prev) => prev.map((st) => ({ ...st, status })));
  }

  async function handleSaveAttendance() {
    if (!selectedClass || students.length === 0) return;
    setSaving(true);
    setMessage(null);
    try {
      const payload = {
        className: selectedClass,
        date: attendanceDate,
        records: students.map((st) => ({
          userId: st.userId,
          status: st.status,
          notes: st.notes || '',
        })),
      };
      const res = await axiosClient.post('/attendance/teacher/class-submit', payload);
      setMessage({ type: 'success', text: res.data?.message || 'Attendance saved.' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save attendance.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-6 rounded-xl bg-white p-5 shadow-sm border border-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Class Attendance Sheet</h2>
          <p className="text-xs text-slate-500">
            Click an assigned class below to view students and mark Present, Absent, or Leave. Records sync with Admin and Student portals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-700">Date:</label>
          <input
            type="date"
            value={attendanceDate}
            onChange={(e) => setAttendanceDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Your Assigned Classes {classesInfo.assignedWing ? `(${classesInfo.assignedWing})` : ''}
        </p>

        {loadingClasses ? (
          <p className="text-sm text-slate-500">Loading assigned classes...</p>
        ) : classesInfo.assignedClasses.length === 0 ? (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            No classes are assigned to your profile yet. Ask Admin to assign classes in Staff & Credentials.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {classesInfo.classesWithCounts.map((cls) => {
              const isActive = selectedClass === cls.className;
              return (
                <button
                  key={cls.className}
                  type="button"
                  onClick={() => setSelectedClass(cls.className)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold border transition ${
                    isActive
                      ? 'bg-blue-900 text-white border-blue-900'
                      : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cls.className}{' '}
                  <span
                    className={`ml-1.5 text-xs ${
                      isActive ? 'text-blue-200' : 'text-slate-500'
                    }`}
                  >
                    ({cls.studentCount})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {message && (
        <div
          className={`rounded-lg px-4 py-2.5 text-sm font-medium border ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {selectedClass && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-slate-800">
              {selectedClass} — Students ({students.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => markAll('Present')}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={handleSaveAttendance}
                disabled={saving || students.length === 0}
                className="rounded-lg bg-blue-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Class Attendance'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-xs uppercase text-slate-600">
                  <th className="py-2 px-3">Reg #</th>
                  <th className="py-2 px-3">Student Name</th>
                  <th className="py-2 px-3">Section</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingStudents ? (
                  <tr>
                    <td colSpan="4" className="py-6 text-center text-slate-500">
                      Loading students...
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-6 text-center text-slate-500">
                      No students enrolled in {selectedClass} yet.
                    </td>
                  </tr>
                ) : (
                  students.map((st) => (
                    <tr key={st.userId} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono text-xs">{st.regNumber}</td>
                      <td className="py-2 px-3 font-medium text-slate-800">{st.fullName}</td>
                      <td className="py-2 px-3 text-xs text-slate-600">{st.section || '—'}</td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1.5">
                          {['Present', 'Absent', 'Leave'].map((opt) => {
                            const active = st.status === opt;
                            const activeStyle =
                              opt === 'Present'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : opt === 'Leave'
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-red-700 text-white border-red-700';
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => updateStudentStatus(st.userId, opt)}
                                className={`rounded-md px-2.5 py-1 text-xs font-semibold border ${
                                  active
                                    ? activeStyle
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}