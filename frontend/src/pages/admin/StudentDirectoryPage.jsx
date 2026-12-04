import React, { useEffect, useRef, useState } from 'react';
import { Search, Printer, X, Pencil, Trash2, Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import StatusBadge from '../../components/common/StatusBadge';
import AdmissionPrintSheet from '../../components/admin/AdmissionPrintSheet';
import axiosClient from '../../api/axiosClient';
import { ADMIN_NAV } from './AdminDashboard';
import { ACADEMIC_WINGS } from '../../constants/academics';

const StudentDirectoryPage = () => {
  const [students, setStudents] = useState([]);
  const [wing, setWing] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loadingPrint, setLoadingPrint] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [showPasswords, setShowPasswords] = useState(true);
  const [deletingId, setDeletingId] = useState('');
  const abortControllerRef = useRef(null);

  // Edit modal state
  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState({
    studentName: '',
    fatherName: '',
    regNumber: '',
    wing: '',
    programOrClass: '',
    section: '',
    sessionBatch: '',
    contactNumber: '',
    username: '',
    password: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchStudents = async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setLoading(true);
      const params = {};
      if (wing) params.wing = wing;
      if (search.trim()) params.search = search.trim();
      const res = await axiosClient.get('/admin/students', {
        params,
        signal: controller.signal,
      });
      if (res.data?.success) setStudents(res.data.data);
    } catch (err) {
      if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
        console.error(err);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchStudents();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [wing]);

  const handleViewPrint = async (student) => {
    // Open immediately with list data, then hydrate full profile (including photoUrl)
    setSelectedStudent(student);
    setLoadingPrint(true);
    try {
      const res = await axiosClient.get(`/admin/students/${student._id}`);
      if (res.data?.success && res.data.data) {
        setSelectedStudent(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load full student print profile:', err);
    } finally {
      setLoadingPrint(false);
    }
  };

  const openEditModal = (student) => {
    setEditingStudent(student);
    setEditForm({
      studentName: student.studentName || '',
      fatherName: student.fatherName || '',
      regNumber: student.officeUse?.regNumber || '',
      wing: student.wing || '',
      programOrClass: student.programOrClass || '',
      section: student.section || '',
      sessionBatch: student.sessionBatch || '',
      contactNumber: student.contactNumber || '',
      username: student.user?.username || '',
      password: '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingEdit(true);
    setBanner({ type: '', text: '' });

    try {
      const payload = {
        studentName: editForm.studentName,
        fatherName: editForm.fatherName,
        regNumber: editForm.regNumber,
        wing: editForm.wing,
        programOrClass: editForm.programOrClass,
        section: editForm.section,
        sessionBatch: editForm.sessionBatch,
        contactNumber: editForm.contactNumber,
        username: editForm.username,
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password.trim();
      }

      const res = await axiosClient.put(`/admin/students/${editingStudent._id}`, payload);
      if (res.data?.success) {
        setBanner({ type: 'success', text: res.data.message || 'Student record updated.' });
        if (res.data.data) {
          setStudents((prev) =>
            prev.map((item) => (item._id === editingStudent._id ? res.data.data : item))
          );
        } else {
          fetchStudents();
        }
        setEditingStudent(null);
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update student record.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteStudent = async (student) => {
    const confirmed = window.confirm(
      `Permanently delete the complete record of "${student.studentName}" (${student.officeUse?.regNumber || student.user?.username || 'Student'}) including portal login account? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(student._id);
    setBanner({ type: '', text: '' });
    try {
      const res = await axiosClient.delete(`/admin/students/${student._id}`);
      if (res.data?.success) {
        setStudents((prev) => prev.filter((item) => item._id !== student._id));
        if (selectedStudent?._id === student._id) setSelectedStudent(null);
        setBanner({
          type: 'success',
          text: res.data.message || `Deleted complete record for ${student.studentName}.`,
        });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete student record.',
      });
    } finally {
      setDeletingId('');
    }
  };

  return (
    <PortalLayout title="Admin — Enrolled Student Directory" navItems={ADMIN_NAV}>
      <div className="space-y-5">
        {banner.text && (
          <div
            className={`p-3.5 rounded-xl text-xs sm:text-sm flex items-start gap-2 border ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {banner.type === 'success' ? (
              <CheckCircle2 size={17} className="shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
            )}
            <span className="font-medium">{banner.text}</span>
          </div>
        )}

        {selectedStudent ? (
          <div className="space-y-4">
            <div className="no-print flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
              <p className="text-xs sm:text-sm font-bold text-slate-800">
                Admission Form Preview: {selectedStudent.studentName} ({selectedStudent.officeUse?.regNumber})
                {loadingPrint && <span className="ml-2 text-xs font-normal text-slate-500">Loading photo...</span>}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-950 text-white text-xs font-semibold"
                >
                  <Printer size={14} />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
                >
                  <X size={14} />
                  <span>Close</span>
                </button>
              </div>
            </div>

            <AdmissionPrintSheet student={selectedStudent} />
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Enrolled Students ({students.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  {showPasswords ? <EyeOff size={13} /> : <Eye size={13} />}
                  <span>{showPasswords ? 'Hide Passwords' : 'Show Passwords'}</span>
                </button>

                <select
                  value={wing}
                  onChange={(e) => setWing(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">All Academic Wings</option>
                  {Object.values(ACADEMIC_WINGS).map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchStudents()}
                    placeholder="Name, Reg #, Father, CNIC..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <button
                  type="button"
                  onClick={fetchStudents}
                  className="px-3 py-1.5 rounded-lg bg-blue-950 text-white text-xs font-semibold"
                >
                  Search
                </button>
              </div>
            </div>

            {loading ? (
              <p className="text-xs text-slate-500 py-4">Loading enrolled students...</p>
            ) : students.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No enrolled students found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2.5 px-3 font-semibold">Reg #</th>
                      <th className="py-2.5 px-3 font-semibold">Student & Father</th>
                      <th className="py-2.5 px-3 font-semibold">Class / Program</th>
                      <th className="py-2.5 px-3 font-semibold">Section</th>
                      <th className="py-2.5 px-3 font-semibold">Contact</th>
                      <th className="py-2.5 px-3 font-semibold">Username & Password</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((s) => (
                      <tr key={s._id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-blue-950">
                          {s.officeUse?.regNumber}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-slate-900">{s.studentName}</p>
                          <p className="text-[11px] text-slate-500">S/O {s.fatherName}</p>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">
                          {s.programOrClass}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{s.section}</td>
                        <td className="py-2.5 px-3 text-slate-600">{s.contactNumber}</td>
                        <td className="py-2.5 px-3">
                          <div className="space-y-1">
                            <StatusBadge
                              label={s.user?.username || '—'}
                              variant={s.user?.isActive ? 'student' : 'inactive'}
                            />
                            <div className="font-mono text-[11px] text-slate-700">
                              Pass:{' '}
                              <span className="font-semibold text-slate-900">
                                {s.user?.portalPassword
                                  ? showPasswords
                                    ? s.user.portalPassword
                                    : '••••••••'
                                  : 'Not recorded'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleViewPrint(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-slate-800 font-medium"
                          >
                            <Printer size={12} />
                            <span>View / Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white font-medium"
                          >
                            <Pencil size={12} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === s._id}
                            onClick={() => handleDeleteStudent(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-medium disabled:opacity-60"
                          >
                            <Trash2 size={12} />
                            <span>{deletingId === s._id ? 'Deleting...' : 'Delete'}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Edit Student Modal */}
        {editingStudent && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Edit Student — {editingStudent.studentName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Update student profile details and portal login credentials.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.studentName}
                    onChange={(e) => setEditForm({ ...editForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Father Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.fatherName}
                    onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reg #</label>
                  <input
                    type="text"
                    value={editForm.regNumber}
                    onChange={(e) => setEditForm({ ...editForm, regNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Academic Wing</label>
                  <select
                    value={editForm.wing}
                    onChange={(e) => setEditForm({ ...editForm, wing: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.values(ACADEMIC_WINGS).map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Class / Program *</label>
                  <input
                    type="text"
                    required
                    value={editForm.programOrClass}
                    onChange={(e) => setEditForm({ ...editForm, programOrClass: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    value={editForm.section}
                    onChange={(e) => setEditForm({ ...editForm, section: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Number *</label>
                  <input
                    type="text"
                    required
                    value={editForm.contactNumber}
                    onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Session Batch</label>
                  <input
                    type="text"
                    value={editForm.sessionBatch}
                    onChange={(e) => setEditForm({ ...editForm, sessionBatch: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Portal Username</label>
                  <input
                    type="text"
                    value={editForm.username}
                    onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    New Password (leave blank to keep current)
                  </label>
                  <input
                    type="text"
                    minLength={6}
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    placeholder={editingStudent.user?.portalPassword || 'Min 6 characters'}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingStudent(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-4 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white font-semibold disabled:opacity-60"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

export default StudentDirectoryPage;