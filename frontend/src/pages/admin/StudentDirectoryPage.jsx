import React, { useEffect, useState } from 'react';
import { Search, Printer, X } from 'lucide-react';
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

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const params = {};
      if (wing) params.wing = wing;
      if (search.trim()) params.search = search.trim();
      const res = await axiosClient.get('/admin/students', { params });
      if (res.data?.success) setStudents(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [wing]);

  return (
    <PortalLayout title="Admin — Enrolled Student Directory" navItems={ADMIN_NAV}>
      <div className="space-y-5">
        {selectedStudent ? (
          <div className="space-y-4">
            <div className="no-print flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
              <p className="text-xs sm:text-sm font-bold text-slate-800">
                Admission Form Preview: {selectedStudent.studentName} ({selectedStudent.officeUse?.regNumber})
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
                      <th className="py-2.5 px-3 font-semibold">Portal ID</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Admission Form</th>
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
                          <StatusBadge
                            label={s.user?.username || '—'}
                            variant={s.user?.isActive ? 'student' : 'inactive'}
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-slate-800 font-medium"
                          >
                            <Printer size={12} />
                            <span>View / Print</span>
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
      </div>
    </PortalLayout>
  );
};

export default StudentDirectoryPage;