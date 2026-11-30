import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  GraduationCap,
  ClipboardCheck,
  Award,
  FileCheck2,
  DoorOpen,
  ClipboardList,
  Bell,
  KeyRound,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { ACADEMIC_WINGS } from '../../constants/academics';

export const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard },
  { label: 'Enroll Student', to: '/admin/enroll-student', icon: UserPlus },
  { label: 'Student Directory', to: '/admin/students', icon: GraduationCap },
  { label: 'Staff & Credentials', to: '/admin/users', icon: Users },
  { label: 'Attendance', to: '/admin/attendance', icon: ClipboardCheck },
  { label: 'DMC Generation', to: '/admin/dmc', icon: Award },
  { label: 'OMR System', to: '/admin/omr', icon: FileCheck2 },
  { label: 'Gate Pass', to: '/admin/gate-pass', icon: DoorOpen },
];

export const ADMIN_SIDEBAR_NAV = [
  { label: 'Performance Review', to: '/admin/performance', icon: ClipboardList },
  { label: 'Certificates', to: '/admin/certificates', icon: Award },
  { label: 'Notifications', to: '/admin/notifications', icon: Bell },
];

const AdminDashboard = () => {
  const { user, updateStoredUser } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  // Admin self-service password/profile update state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    const fetchOverview = async () => {
      try {
        const res = await axiosClient.get('/admin/overview');
        if (res.data?.success) setOverview(res.data.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchOverview();
  }, []);

  const handleAdminPasswordUpdate = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });
    setSavingPwd(true);
    try {
      const res = await axiosClient.put('/auth/change-password', {
        fullName,
        currentPassword,
        newPassword,
      });
      if (res.data?.success) {
        updateStoredUser(res.data.user);
        setCurrentPassword('');
        setNewPassword('');
        setPwdMsg({ type: 'success', text: 'Admin credentials updated successfully.' });
      }
    } catch (err) {
      setPwdMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update password.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <PortalLayout
      title="Admin Control Portal"
      navItems={ADMIN_NAV}
      sidebarItems={ADMIN_SIDEBAR_NAV}
    >
      <div className="space-y-6">
        {/* Welcome + Quick Actions */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Welcome, {user?.fullName || 'Administrator'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage admissions across School (Nursery–10), FSc/ICS (Part-I & II), and DIT 1st Year,
              and control portal credentials for Teachers, Students, and Accountants.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/enroll-student"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold"
            >
              <UserPlus size={15} />
              <span>New Student Admission</span>
            </Link>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              <Users size={15} />
              <span>Create Teacher / Accountant</span>
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Enrolled Students</p>
            <p className="text-2xl font-extrabold text-blue-950 mt-1">
              {loading ? '...' : overview?.totalStudents ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Teachers</p>
            <p className="text-2xl font-extrabold text-sky-700 mt-1">
              {loading ? '...' : overview?.totalTeachers ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Accountants</p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">
              {loading ? '...' : overview?.totalAccountants ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Total Portal Accounts</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {loading ? '...' : overview?.totalStaffAndStudents ?? 0}
            </p>
          </div>
        </div>

        {/* Wing Breakdown + Admin Password Change */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Academic Wings Overview */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Enrolled Students by Academic Wing
            </h3>
            <div className="space-y-3">
              {Object.values(ACADEMIC_WINGS).map((wing) => {
                const count = overview?.wingBreakdown?.[wing] || 0;
                return (
                  <div
                    key={wing}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <span className="text-xs font-semibold text-slate-800">{wing}</span>
                    <span className="px-2.5 py-1 rounded-md bg-blue-950 text-white text-xs font-bold">
                      {count} Students
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Admin Credentials Update */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center gap-2 mb-3">
              <KeyRound size={17} className="text-blue-950" />
              <h3 className="text-sm font-bold text-slate-900">
                Change Admin Password & Profile
              </h3>
            </div>

            {pwdMsg.text && (
              <div
                className={`mb-3 p-2.5 rounded-lg text-xs flex items-center gap-2 border ${
                  pwdMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {pwdMsg.type === 'success' ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertCircle size={15} />
                )}
                <span>{pwdMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleAdminPasswordUpdate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Display Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    New Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingPwd}
                className="px-4 py-2 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs font-semibold disabled:opacity-60"
              >
                {savingPwd ? 'Updating...' : 'Update Admin Credentials'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};

export default AdminDashboard;