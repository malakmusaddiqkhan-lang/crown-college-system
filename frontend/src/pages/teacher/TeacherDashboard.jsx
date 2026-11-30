import React, { useState } from 'react';
import { ClipboardCheck, BookOpen, FileCheck2 } from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import NotificationBoard from '../../components/common/NotificationBoard';
import TeacherAttendanceSection from '../../components/TeacherAttendanceSection';
import TeacherAcademicsSection from '../../components/TeacherAcademicsSection';
import TeacherHomeworkReviewSection from '../../components/TeacherHomeworkReviewSection';
import { useAuth } from '../../context/AuthContext';

const TeacherDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('attendance');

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
    <PortalLayout title="Teacher Mobile & Web Portal">
      <div className="space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-blue-950">
              Welcome, {user?.fullName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Your Teacher Portal account (
              <span className="font-mono font-semibold">{user?.username}</span>) is active.
              Mark class attendance, publish diary/homework, or review student submissions.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === 'attendance'
                  ? 'bg-blue-950 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ClipboardCheck size={15} />
              <span>Class Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('academics')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === 'academics'
                  ? 'bg-blue-950 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BookOpen size={15} />
              <span>Diary, Homework & Schedules</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('submissions')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === 'submissions'
                  ? 'bg-blue-950 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileCheck2 size={15} />
              <span>Student Submissions</span>
            </button>
          </div>
        </div>

        <NotificationBoard heading="College Notices & Staff Announcements" />

        {activeTab === 'attendance' ? (
          <TeacherAttendanceSection token={token} />
        ) : activeTab === 'academics' ? (
          <TeacherAcademicsSection />
        ) : (
          <TeacherHomeworkReviewSection />
        )}
      </div>
    </PortalLayout>
  );
};

export default TeacherDashboard;