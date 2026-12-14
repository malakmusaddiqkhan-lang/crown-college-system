import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  RotateCcw,
  Power,
  CheckCircle2,
  AlertCircle,
  BookMarked,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import StatusBadge from '../../components/common/StatusBadge';
import axiosClient from '../../api/axiosClient';
import { ADMIN_NAV } from './AdminDashboard';

const NON_LOGIN_ROLES = new Set([
  'non_login',
  'staff_non_login',
  'non-login',
  'peon',
  'guard',
  'clerk',
  'class_4',
  'class 4',
  'class4',
]);

const DESIGNATION_PRESETS = ['Peon', 'Guard', 'Clerk', 'Class 4'];

const INITIAL_STAFF = {
  role: 'teacher',
  fullName: '',
  username: '',
  password: '',
  employeeId: '',
  phone: '',
  email: '',
  cnic: '',
  qualification: '',
  designation: '',
  assignedSubjects: '',
  assignedClasses: '',
};

const QUICK_CLASSES = [
  'Nursery',
  'Prep',
  'Class 1st',
  'Class 2nd',
  'Class 3rd',
  'Class 4th',
  'Class 5th',
  'Class 6th',
  'Class 7th',
  'Class 8th',
  'Class 9th',
  'Class 10th',
  'FSc Pre-Medical (Part-I)',
  'FSc Pre-Medical (Part-II)',
  'FSc Pre-Engineering (Part-I)',
  'FSc Pre-Engineering (Part-II)',
  'ICS (Part-I)',
  'ICS (Part-II)',
  'DIT 1st Year',
];

const isNonLoginRole = (roleValue = '') =>
  NON_LOGIN_ROLES.has(String(roleValue || '').trim().toLowerCase());

const normalizeDirectoryEntry = (item, idx = 0, forcedNonLogin = false) => {
  const rawRole = item?.role || item?.staffRole || (forcedNonLogin ? 'staff_non_login' : 'staff');
  const nonLogin =
    forcedNonLogin ||
    item?.hasPortalAccount === false ||
    item?.isNonLogin === true ||
    isNonLoginRole(rawRole);

  return {
    ...item,
    _id:
      item?._id ||
      item?.id ||
      item?.staffProfileId ||
      item?.userId ||
      `staff-${idx}`,
    fullName: item?.fullName || item?.name || item?.staffName || 'Unnamed Staff',
    username: item?.username || '',
    role: rawRole,
    designation: item?.designation || item?.staffProfile?.designation || '',
    employeeId: item?.employeeId || item?.staffProfile?.employeeId || '',
    phone: item?.phone || item?.staffProfile?.phone || '',
    isActive: item?.isActive !== undefined ? Boolean(item.isActive) : true,
    hasPortalAccount: !nonLogin,
    isNonLoginStaff: nonLogin,
    staffProfile: {
      ...(item?.staffProfile || {}),
      designation: item?.designation || item?.staffProfile?.designation || '',
      employeeId: item?.employeeId || item?.staffProfile?.employeeId || '',
      phone: item?.phone || item?.staffProfile?.phone || '',
    },
  };
};

const ManageUsersPage = () => {
  const [form, setForm] = useState(INITIAL_STAFF);
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showPasswords, setShowPasswords] = useState(true);
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Assign Classes & Subjects modal state for existing teachers
  const [assignModalUser, setAssignModalUser] = useState(null);
  const [editClassesText, setEditClassesText] = useState('');
  const [editSubjectsText, setEditSubjectsText] = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);

  const nonLoginMode = isNonLoginRole(form.role);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (roleFilter) params.role = roleFilter;
      if (search.trim()) params.search = search.trim();

      const res = await axiosClient.get('/admin/users', { params });
      let combined = [];

      if (res.data?.success && Array.isArray(res.data.data)) {
        combined = res.data.data.map((u, idx) => normalizeDirectoryEntry(u, idx, false));
      }

      // Also fetch non-login staff if backend exposes a dedicated endpoint
      try {
        const nonLoginRes = await axiosClient.get('/admin/non-login-staff', { params });
        if (nonLoginRes.data?.success && Array.isArray(nonLoginRes.data.data)) {
          const existingIds = new Set(combined.map((entry) => String(entry._id)));
          nonLoginRes.data.data.forEach((entry, idx) => {
            const normalized = normalizeDirectoryEntry(entry, `nl-${idx}`, true);
            if (!existingIds.has(String(normalized._id))) {
              existingIds.add(String(normalized._id));
              combined.push(normalized);
            }
          });
        }
      } catch {
        // Ignore if backend handles non-login staff directly inside /admin/users
      }

      setUsers(combined);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const handleRoleChange = (nextRole) => {
    const nextIsNonLogin = isNonLoginRole(nextRole);
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      username: nextIsNonLogin ? '' : prev.username,
      password: nextIsNonLogin ? '' : prev.password,
      assignedSubjects: nextIsNonLogin ? '' : prev.assignedSubjects,
      assignedClasses: nextIsNonLogin ? '' : prev.assignedClasses,
      designation:
        nextIsNonLogin && !prev.designation && DESIGNATION_PRESETS.includes(nextRole)
          ? nextRole
          : prev.designation,
    }));
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setBanner({ type: '', text: '' });
    setSubmitting(true);

    try {
      const requiresPortalCredentials = !nonLoginMode;
      const trimmedName = form.fullName.trim();
      const trimmedDesignation =
        form.designation.trim() ||
        (DESIGNATION_PRESETS.includes(form.role) ? form.role : '');

      if (!trimmedName) {
        setBanner({ type: 'error', text: 'Full Name is required.' });
        setSubmitting(false);
        return;
      }

      if (nonLoginMode && !trimmedDesignation) {
        setBanner({
          type: 'error',
          text: 'Please select or enter a designation (e.g., Peon, Guard, Clerk, Class 4).',
        });
        setSubmitting(false);
        return;
      }

      const payload = {
        ...form,
        fullName: trimmedName,
        designation: trimmedDesignation,
        hasPortalAccount: requiresPortalCredentials,
        isNonLogin: nonLoginMode,
        username: requiresPortalCredentials ? form.username.trim() : undefined,
        password: requiresPortalCredentials ? form.password : undefined,
        assignedSubjects:
          form.role === 'teacher'
            ? form.assignedSubjects
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
        assignedClasses:
          form.role === 'teacher'
            ? form.assignedClasses
                .split(',')
                .map((c) => c.trim())
                .filter(Boolean)
            : [],
      };

      const res = await axiosClient.post('/admin/staff', payload);
      if (res.data?.success) {
        setBanner({
          type: 'success',
          text: requiresPortalCredentials
            ? `${res.data.message} Login ID: ${payload.username} | Password: ${form.password}`
            : `${res.data.message || 'Non-login staff added.'} (${trimmedName} — ${trimmedDesignation})`,
        });
        setForm(INITIAL_STAFF);
        fetchUsers();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create staff record.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openAssignModal = (staffUser) => {
    const existingClasses = Array.isArray(staffUser?.staffProfile?.assignedClasses)
      ? staffUser.staffProfile.assignedClasses
      : [];
    const existingSubjects = Array.isArray(staffUser?.staffProfile?.assignedSubjects)
      ? staffUser.staffProfile.assignedSubjects
      : [];
    setAssignModalUser(staffUser);
    setEditClassesText(existingClasses.join(', '));
    setEditSubjectsText(existingSubjects.join(', '));
  };

  const toggleQuickClass = (classLabel) => {
    const current = editClassesText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const exists = current.some((c) => c.toLowerCase() === classLabel.toLowerCase());
    const next = exists
      ? current.filter((c) => c.toLowerCase() !== classLabel.toLowerCase())
      : [...current, classLabel];
    setEditClassesText(next.join(', '));
  };

  const handleSaveAssignments = async (e) => {
    e.preventDefault();
    if (!assignModalUser) return;
    setSavingAssignment(true);
    setBanner({ type: '', text: '' });

    try {
      const assignedClasses = editClassesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const assignedSubjects = editSubjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await axiosClient.patch(`/admin/staff/${assignModalUser._id}/assignments`, {
        assignedClasses,
        assignedSubjects,
      });

      if (res.data?.success) {
        setBanner({
          type: 'success',
          text: `${res.data.message} Classes: ${assignedClasses.join(', ') || 'None'}`,
        });
        setAssignModalUser(null);
        fetchUsers();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save class & subject assignments.',
      });
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleToggleStatus = async (userId) => {
    try {
      const res = await axiosClient.patch(`/admin/users/${userId}/status`);
      if (res.data?.success) {
        setBanner({ type: 'success', text: res.data.message });
        fetchUsers();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update account status.',
      });
    }
  };

  const handleResetPassword = async (userId, username) => {
    const newPassword = window.prompt(`Enter new password (min 6 chars) for '${username}':`);
    if (!newPassword) return;
    if (newPassword.length < 6) {
      alert('Password must be at least 6 characters.');
      return;
    }

    try {
      const res = await axiosClient.patch(`/admin/users/${userId}/reset-password`, {
        newPassword,
      });
      if (res.data?.success) {
        setBanner({
          type: 'success',
          text: `${res.data.message} New Password: ${newPassword}`,
        });
        fetchUsers();
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to reset password.',
      });
    }
  };

  const selectedClassSet = new Set(
    editClassesText
      .split(',')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean)
  );

  return (
    <PortalLayout title="Admin — Staff & Portal Credentials" navItems={ADMIN_NAV}>
      <div className="space-y-6">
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

        {/* Create Portal Account or Non-Login Staff Form */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <UserPlus size={18} className="text-blue-950" />
            <h2 className="text-base font-bold text-slate-900">
              {nonLoginMode
                ? 'Add Non-Login Staff (Peon, Guard, Clerk, Class 4)'
                : 'Create Teacher or Accountant Portal Account'}
            </h2>
          </div>

          <form onSubmit={handleCreateStaff} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Staff Type / Portal Role *
              </label>
              <select
                value={form.role}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="teacher">Teacher Portal</option>
                <option value="accountant">Accountant Portal</option>
                <option value="staff_non_login">Non-Login Staff (No Portal / Credentials)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder={
                  nonLoginMode ? 'e.g., Muhammad Bilal' : 'e.g., Prof. Tariq Ahmad'
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employee ID {nonLoginMode ? '' : '*'}
              </label>
              <input
                type="text"
                required={!nonLoginMode}
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                placeholder={nonLoginMode ? 'e.g., CCS-STF-01' : 'e.g., CCS-TCH-01'}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {!nonLoginMode && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Login Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="e.g., HarisT1"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Initial Password *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 6 characters"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone #</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="03XX-XXXXXXX"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {!nonLoginMode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Qualification
                </label>
                <input
                  type="text"
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                  placeholder="e.g., MSc Physics / B.Com"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Designation {nonLoginMode ? '*' : ''}
              </label>
              <input
                type="text"
                required={nonLoginMode}
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder={
                  nonLoginMode
                    ? 'Peon, Guard, Clerk, Class 4'
                    : 'e.g., Senior Lecturer / Chief Accountant'
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              {nonLoginMode && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {DESIGNATION_PRESETS.map((preset) => {
                    const active =
                      form.designation.trim().toLowerCase() === preset.toLowerCase();
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setForm({ ...form, designation: preset })}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
                          active
                            ? 'bg-blue-950 text-white border-blue-950'
                            : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">CNIC</label>
              <input
                type="text"
                value={form.cnic}
                onChange={(e) => setForm({ ...form, cnic: e.target.value })}
                placeholder="15602-XXXXXXX-X"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {nonLoginMode && (
              <div className="sm:col-span-2 lg:col-span-3 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
                No portal login or password is created for this staff member. Once saved, they appear
                in the staff & salary roster so the accountant can assign and release their salary.
              </div>
            )}

            {form.role === 'teacher' && (
              <>
                <div className="sm:col-span-2 lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Subjects (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.assignedSubjects}
                    onChange={(e) => setForm({ ...form, assignedSubjects: e.target.value })}
                    placeholder="e.g., Physics, Mathematics, DIT Office Automation"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Classes (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.assignedClasses}
                    onChange={(e) => setForm({ ...form, assignedClasses: e.target.value })}
                    placeholder="e.g., FSc Pre-Engineering (Part-I), Class 10th"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2 lg:col-span-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold disabled:opacity-60"
              >
                {submitting
                  ? nonLoginMode
                    ? 'Saving Staff...'
                    : 'Creating Account...'
                  : nonLoginMode
                  ? 'Save Non-Login Staff'
                  : 'Create Portal Account & Issue Credentials'}
              </button>
            </div>
          </form>
        </div>

        {/* All Staff & Portal Users Table */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-bold text-slate-900">
              All Staff & Issued Portal Accounts ({users.length})
            </h3>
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
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">All Roles</option>
                <option value="teacher">Teachers</option>
                <option value="student">Students</option>
                <option value="accountant">Accountants</option>
                <option value="staff_non_login">Non-Login Staff</option>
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
                  onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                  placeholder="Search name, designation or ID..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={fetchUsers}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-medium"
              >
                Filter
              </button>
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-4">Loading staff & portal accounts...</p>
          ) : users.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No staff records match your filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-3 font-semibold">Full Name</th>
                    <th className="py-2.5 px-3 font-semibold">Username / Access</th>
                    <th className="py-2.5 px-3 font-semibold">Role / Designation</th>
                    <th className="py-2.5 px-3 font-semibold">Assigned Classes & Details</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const classes = u.staffProfile?.assignedClasses || [];
                    const subjects = u.staffProfile?.assignedSubjects || [];
                    const entryIsNonLogin =
                      u.isNonLoginStaff ||
                      u.hasPortalAccount === false ||
                      isNonLoginRole(u.role);
                    const designationLabel =
                      u.designation || u.staffProfile?.designation || '';

                    return (
                      <tr key={u._id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          <div>{u.fullName}</div>
                          {u.employeeId && (
                            <div className="text-[11px] font-normal text-slate-500">
                              ID: {u.employeeId}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {entryIsNonLogin ? (
                            <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              Non-Login Staff
                            </span>
                          ) : (
                            <>
                              <div className="font-mono text-xs font-bold text-blue-950">
                                {u.username}
                              </div>
                              <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                                Pass:{' '}
                                <span className="font-semibold text-slate-900">
                                  {u.portalPassword
                                    ? showPasswords
                                      ? u.portalPassword
                                      : '••••••••'
                                    : 'Use Reset Pass'}
                                </span>
                              </div>
                            </>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusBadge
                            label={
                              entryIsNonLogin
                                ? (designationLabel || 'NON-LOGIN STAFF').toUpperCase()
                                : String(u.role || 'STAFF').toUpperCase()
                            }
                            variant={entryIsNonLogin ? 'default' : u.role}
                          />
                          {!entryIsNonLogin && designationLabel && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {designationLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {u.role === 'teacher' ? (
                            <div className="space-y-0.5">
                              <div className="font-semibold text-slate-800">
                                Classes: {classes.length > 0 ? classes.join(', ') : 'Unassigned'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Subjects: {subjects.length > 0 ? subjects.join(', ') : '—'}
                              </div>
                            </div>
                          ) : (
                            <div>
                              {u.phone || '—'}
                              {entryIsNonLogin && u.cnic ? (
                                <div className="text-[11px] text-slate-500">CNIC: {u.cnic}</div>
                              ) : null}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusBadge
                            label={u.isActive ? 'Active' : 'Suspended'}
                            variant={u.isActive ? 'active' : 'inactive'}
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          {u.role === 'teacher' && !entryIsNonLogin && (
                            <button
                              type="button"
                              onClick={() => openAssignModal(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white font-medium"
                            >
                              <BookMarked size={12} />
                              <span>Assign Classes</span>
                            </button>
                          )}
                          {!entryIsNonLogin && (
                            <button
                              type="button"
                              onClick={() => handleResetPassword(u._id, u.username)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 font-medium"
                            >
                              <RotateCcw size={12} />
                              <span>Reset Pass</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u._id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-medium text-white ${
                              u.isActive
                                ? 'bg-rose-600 hover:bg-rose-700'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            <Power size={12} />
                            <span>{u.isActive ? 'Suspend' : 'Activate'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Assign Classes & Subjects Modal */}
        {assignModalUser && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Assign Classes & Subjects — {assignModalUser.fullName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    @{assignModalUser.username} • Controls which classes the teacher can manage and
                    publish diary, homework & schedules for.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignModalUser(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveAssignments} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Quick Select Classes (Click to toggle)
                  </label>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg bg-slate-50 border border-slate-200">
                    {QUICK_CLASSES.map((cls) => {
                      const active = selectedClassSet.has(cls.toLowerCase());
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => toggleQuickClass(cls)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                            active
                              ? 'bg-blue-950 text-white'
                              : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {cls}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Classes (comma separated)
                  </label>
                  <input
                    type="text"
                    value={editClassesText}
                    onChange={(e) => setEditClassesText(e.target.value)}
                    placeholder="e.g., Class 4th, Class 9th, FSc Pre-Medical (Part-I)"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Subjects (comma separated)
                  </label>
                  <input
                    type="text"
                    value={editSubjectsText}
                    onChange={(e) => setEditSubjectsText(e.target.value)}
                    placeholder="e.g., Science, Mathematics, Physics"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAssignModalUser(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAssignment}
                    className="px-4 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {savingAssignment ? 'Saving...' : 'Save Assignments'}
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

export default ManageUsersPage;