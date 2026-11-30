import React, { useEffect, useState } from 'react';
import PortalLayout from '../../components/layout/PortalLayout';
import AdminAttendancePanel from '../../components/AdminAttendancePanel';
import { ADMIN_NAV } from './AdminDashboard';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';

const AdminAttendancePage = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);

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

  useEffect(() => {
    const loadPeople = async () => {
      try {
        const [studentsRes, usersRes] = await Promise.allSettled([
          axiosClient.get('/admin/students'),
          axiosClient.get('/admin/users'),
        ]);

        if (studentsRes.status === 'fulfilled') {
          const payload = studentsRes.value?.data;
          const list = Array.isArray(payload)
            ? payload
            : payload?.students || payload?.data || [];
          setStudents(list);
        }

        if (usersRes.status === 'fulfilled') {
          const payload = usersRes.value?.data;
          const rawList = Array.isArray(payload)
            ? payload
            : payload?.staff || payload?.users || payload?.data || [];
          // Keep teachers and accountants for manual staff attendance & ID cards
          const staffOnly = rawList.filter((item) => {
            const role = item?.userId?.role || item?.role;
            return role === 'teacher' || role === 'accountant';
          });
          setStaff(staffOnly);
        }
      } catch (err) {
        console.error('Failed to load students/staff for attendance:', err);
      }
    };

    loadPeople();
  }, []);

  return (
    <PortalLayout title="Attendance System" navItems={ADMIN_NAV}>
      <AdminAttendancePanel token={token} students={students} staff={staff} />
    </PortalLayout>
  );
};

export default AdminAttendancePage;