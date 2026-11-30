import React, { useState } from 'react';
import { Printer, CheckCircle2, AlertCircle, UserPlus } from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import AdmissionPrintSheet from '../../components/admin/AdmissionPrintSheet';
import axiosClient from '../../api/axiosClient';
import { ADMIN_NAV } from './AdminDashboard';
import {
  ACADEMIC_WINGS,
  PROGRAMS_BY_WING,
  COLLEGE_OR_DIT_PROGRAMS,
} from '../../constants/academics';

const DEFAULT_WING = ACADEMIC_WINGS.SCHOOL;

const INITIAL_FORM = {
  studentName: '',
  fatherName: '',
  dob: '',
  gender: 'Male',
  address: '',
  permanentAddress: '',
  contactNumber: '',
  wing: DEFAULT_WING,
  programOrClass: PROGRAMS_BY_WING[DEFAULT_WING][0],
  section: 'Boys Rose',
  sessionBatch: '2026',
  photoUrl: '',
  guardian: {
    name: '',
    fatherName: '',
    relation: 'Father',
    contactNumber: '',
    gender: 'Male',
    cnic: '',
    address: '',
    occupation: '',
  },
  previousAcademics: {
    boardOrSchool: '',
    passingYear: '',
    rollNumber: '',
    obtainedMarks: '',
    totalMarks: '',
  },
  officeUse: {
    regNumber: '',
    fileNumber: '',
    certificateNumber: 'N/A',
    admissionDate: new Date().toISOString().slice(0, 10),
  },
  username: '',
  password: '',
};

const EnrollStudentPage = () => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [enrolledRecord, setEnrolledRecord] = useState(null);

  const showPreviousAcademics = COLLEGE_OR_DIT_PROGRAMS.includes(form.programOrClass);

  const handleWingChange = (newWing) => {
    const firstProgram = PROGRAMS_BY_WING[newWing]?.[0] || '';
    setForm((prev) => ({
      ...prev,
      wing: newWing,
      programOrClass: firstProgram,
    }));
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setForm((prev) => ({ ...prev, photoUrl: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await axiosClient.post('/admin/students', form);
      if (res.data?.success) {
        setEnrolledRecord({
          student: res.data.data.student,
          username: res.data.data.user.username,
          initialPassword: form.password,
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to enroll student.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout title="Admin — New Student Admission" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        {enrolledRecord ? (
          <div className="space-y-5">
            <div className="no-print bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-2.5 text-emerald-950">
                <CheckCircle2 size={20} className="shrink-0 mt-0.5 text-emerald-700" />
                <div className="text-xs sm:text-sm">
                  <p className="font-bold">Student Enrolled Successfully!</p>
                  <p className="mt-0.5">
                    Student Portal Login ID:{' '}
                    <span className="font-mono font-bold">{enrolledRecord.username}</span> | Initial
                    Password:{' '}
                    <span className="font-mono font-bold">{enrolledRecord.initialPassword}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-950 text-white text-xs font-semibold"
                >
                  <Printer size={15} />
                  <span>Print Admission Form</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEnrolledRecord(null);
                    setForm(INITIAL_FORM);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold"
                >
                  <UserPlus size={15} />
                  <span>Enroll Another</span>
                </button>
              </div>
            </div>

            <AdmissionPrintSheet
              student={enrolledRecord.student}
              loginUsername={enrolledRecord.username}
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* Section 1: Student Information */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-blue-950 uppercase tracking-wide border-b border-slate-200 pb-2.5 mb-4">
                1. Student Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Academic Wing *
                  </label>
                  <select
                    value={form.wing}
                    onChange={(e) => handleWingChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.values(ACADEMIC_WINGS).map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Class / Program *
                  </label>
                  <select
                    value={form.programOrClass}
                    onChange={(e) => setForm({ ...form, programOrClass: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {(PROGRAMS_BY_WING[form.wing] || []).map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Section *</label>
                  <input
                    type="text"
                    required
                    value={form.section}
                    onChange={(e) => setForm({ ...form, section: e.target.value })}
                    placeholder="e.g., Boys Rose / Girls Tulip / Section A"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.studentName}
                    onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Father Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fatherName}
                    onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of Birth (D.O.B) *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.dob}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender *</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact # *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.contactNumber}
                    onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                    placeholder="03XX-XXXXXXX"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Session / Batch *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.sessionBatch}
                    onChange={(e) => setForm({ ...form, sessionBatch: e.target.value })}
                    placeholder="e.g., 2026 or 2026-2027"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Present Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Mohallah / Village, Swat"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Passport Photo
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="w-full text-xs text-slate-600"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Permanent Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.permanentAddress}
                    onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>

            {/* Conditional Section: Previous Academic Record (FSc / ICS / DIT Only) */}
            {showPreviousAcademics && (
              <div className="bg-sky-50/70 rounded-xl border border-sky-200 p-5">
                <h2 className="text-sm font-bold text-blue-950 uppercase tracking-wide border-b border-sky-200 pb-2.5 mb-4">
                  Previous Academic Record (FSc / ICS / DIT)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Previous Board / School
                    </label>
                    <input
                      type="text"
                      value={form.previousAcademics.boardOrSchool}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          previousAcademics: {
                            ...form.previousAcademics,
                            boardOrSchool: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g., BISE Swat"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Passing Year
                    </label>
                    <input
                      type="text"
                      value={form.previousAcademics.passingYear}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          previousAcademics: {
                            ...form.previousAcademics,
                            passingYear: e.target.value,
                          },
                        })
                      }
                      placeholder="2026"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Roll Number
                    </label>
                    <input
                      type="text"
                      value={form.previousAcademics.rollNumber}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          previousAcademics: {
                            ...form.previousAcademics,
                            rollNumber: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Obtained / Total Marks
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Obt"
                        value={form.previousAcademics.obtainedMarks}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            previousAcademics: {
                              ...form.previousAcademics,
                              obtainedMarks: e.target.value,
                            },
                          })
                        }
                        className="w-1/2 px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Total"
                        value={form.previousAcademics.totalMarks}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            previousAcademics: {
                              ...form.previousAcademics,
                              totalMarks: e.target.value,
                            },
                          })
                        }
                        className="w-1/2 px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 2: Father / Guardian Information */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-blue-950 uppercase tracking-wide border-b border-slate-200 pb-2.5 mb-4">
                2. Father / Guardian Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.guardian.name}
                    onChange={(e) =>
                      setForm({ ...form, guardian: { ...form.guardian, name: e.target.value } })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian F/Name
                  </label>
                  <input
                    type="text"
                    value={form.guardian.fatherName}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        guardian: { ...form.guardian, fatherName: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Relation *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.guardian.relation}
                    onChange={(e) =>
                      setForm({ ...form, guardian: { ...form.guardian, relation: e.target.value } })
                    }
                    placeholder="Father / Brother / Uncle"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Contact # *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.guardian.contactNumber}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        guardian: { ...form.guardian, contactNumber: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian N.I.C / CNIC *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.guardian.cnic}
                    onChange={(e) =>
                      setForm({ ...form, guardian: { ...form.guardian, cnic: e.target.value } })
                    }
                    placeholder="15601-XXXXXXX-X"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={form.guardian.gender}
                    onChange={(e) =>
                      setForm({ ...form, guardian: { ...form.guardian, gender: e.target.value } })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Occupation
                  </label>
                  <input
                    type="text"
                    value={form.guardian.occupation}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        guardian: { ...form.guardian, occupation: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Address
                  </label>
                  <input
                    type="text"
                    value={form.guardian.address}
                    onChange={(e) =>
                      setForm({ ...form, guardian: { ...form.guardian, address: e.target.value } })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: For Office Use & Student Portal Credentials */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-blue-950 uppercase tracking-wide border-b border-slate-200 pb-2.5 mb-4">
                3. For Office Use & Student Portal Login Credentials
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registration # (Reg #) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.officeUse.regNumber}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        officeUse: { ...form.officeUse, regNumber: e.target.value },
                        username: form.username || e.target.value.toLowerCase(),
                      })
                    }
                    placeholder="e.g., 1672-26"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">File #</label>
                  <input
                    type="text"
                    value={form.officeUse.fileNumber}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        officeUse: { ...form.officeUse, fileNumber: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Certificate #
                  </label>
                  <input
                    type="text"
                    value={form.officeUse.certificateNumber}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        officeUse: { ...form.officeUse, certificateNumber: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admission Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.officeUse.admissionDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        officeUse: { ...form.officeUse, admissionDate: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Portal Login Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="e.g., 1672-26"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Initial Student Password *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 6 characters"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-blue-950 hover:bg-blue-900 text-white text-sm font-bold shadow-sm disabled:opacity-60"
              >
                {submitting
                  ? 'Saving Admission...'
                  : 'Complete Admission & Generate Student Portal Login'}
              </button>
            </div>
          </form>
        )}
      </div>
    </PortalLayout>
  );
};

export default EnrollStudentPage;