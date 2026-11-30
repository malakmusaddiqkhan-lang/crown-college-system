import React, { useState } from 'react';
import {
  User,
  ClipboardCheck,
  BookOpen,
  ClipboardList,
  CalendarDays,
  FileSpreadsheet,
  Award,
  FileText,
  Bell,
  DollarSign,
} from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import NotificationBoard from '../../components/common/NotificationBoard';
import StudentAttendanceSection from '../../components/StudentAttendanceSection';
import StudentPortalModules from '../../components/StudentPortalModules';
import { useAuth } from '../../context/AuthContext';

const STUDENT_TABS = [
  { key: 'profile', label: 'Student Profile', icon: User },
  { key: 'attendance', label: 'Attendance Reports', icon: ClipboardCheck },
  { key: 'diary', label: 'My Diary', icon: BookOpen },
  { key: 'homework', label: 'Home Work', icon: ClipboardList },
  { key: 'schedule', label: 'Class Schedule', icon: CalendarDays },
  { key: 'tests', label: 'Tests Schedule', icon: FileSpreadsheet },
  { key: 'dmc', label: 'Progress Report / DMC', icon: Award },
  { key: 'leave', label: 'Leave Applications', icon: FileText },
  { key: 'notices', label: 'Notice Board & Complaints', icon: Bell },
  { key: 'fees', label: 'Students Fee(s)', icon: DollarSign },
];

const StudentDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');

  // Resolve JWT token from AuthContext or localStorage
  const token =
    user?.token ||
    localStorage.getItem('token') ||
    localStorage.getItem('ccs_token') ||
    (() => {
      try {
        const stored = JSON.parse(localStorage.getItem('user') || 'null');
        return stored?.token || '';
      } catch {
        return '';
      }
    })();

  return (
    <PortalLayout title="Student Mobile & Web Portal">
      <div className="space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
          <h2 className="text-base sm:text-lg font-bold text-blue-950">
            Welcome, {user?.fullName}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Your Student Portal account (
            <span className="font-mono font-semibold">{user?.username}</span>) is active.
            Switch between your profile, attendance reports, diary, homework, schedules, and exams.
          </p>
        </div>

        <NotificationBoard heading="College Notices & Student Announcements" />

        {/* Module Navigation Pills */}
        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-wrap gap-1.5">
          {STUDENT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-950 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'attendance' ? (
          <StudentAttendanceSection token={token} />
        ) : (
          <StudentPortalModules activeTab={activeTab} />
        )}
      </div>
    </PortalLayout>
  );
};

export default StudentDashboard;