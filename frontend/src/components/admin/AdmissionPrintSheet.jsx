import React from 'react';
import { COLLEGE_INFO } from '../../constants/collegeInfo';

const Row = ({ label, value }) => (
  <tr className="border-b border-slate-300">
    <td className="w-1/3 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 border-r border-slate-300">
      {label}
    </td>
    <td className="px-3 py-1.5 text-xs text-slate-900">{value || '—'}</td>
  </tr>
);

const AdmissionPrintSheet = ({ student, loginUsername }) => {
  if (!student) return null;

  const hasPrevAcademics =
    student.previousAcademics &&
    (student.previousAcademics.boardOrSchool ||
      student.previousAcademics.rollNumber ||
      student.previousAcademics.obtainedMarks);

  return (
    <div className="print-sheet bg-white border-2 border-slate-800 rounded-lg p-5 sm:p-7 max-w-4xl mx-auto shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b-2 border-slate-800">
        <div className="flex items-center gap-3.5 text-center sm:text-left">
          <img
            src={COLLEGE_INFO.logoPath}
            alt="CCS Logo"
            className="w-16 h-16 object-contain shrink-0"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-blue-950">
              {COLLEGE_INFO.name}
            </h1>
            <p className="text-xs font-medium text-slate-700">{COLLEGE_INFO.address}</p>
            <p className="text-xs font-semibold text-slate-800 mt-0.5">
              PH: {COLLEGE_INFO.contacts.join(' / ')}
            </p>
          </div>
        </div>

        {/* Photo Box */}
        <div className="w-24 h-28 border border-slate-400 rounded flex items-center justify-center overflow-hidden bg-slate-50 shrink-0">
          {student.photoUrl ? (
            <img
              src={student.photoUrl}
              alt={student.studentName}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-[10px] text-slate-400 text-center px-1">Student Photo</span>
          )}
        </div>
      </div>

      <div className="bg-blue-950 text-white text-center py-1.5 text-xs font-bold tracking-wider uppercase">
        Student Admission Form
      </div>

      {/* Campus Sub-table */}
      <table className="w-full border-collapse border-x border-slate-300">
        <tbody>
          <Row label="Branch / Campus" value="Crown College of Sciences, Rahimabad Swat" />
          <Row label="Academic Wing" value={student.wing} />
          <Row label="Portal Login ID" value={loginUsername || student.user?.username} />
        </tbody>
      </table>

      {/* Student Information */}
      <div className="bg-slate-200 text-slate-900 text-center py-1 text-xs font-bold uppercase border-x border-slate-300">
        Student Information
      </div>
      <table className="w-full border-collapse border-x border-slate-300">
        <tbody>
          <Row label="Student Name" value={student.studentName} />
          <Row label="Father Name" value={student.fatherName} />
          <Row label="D.O.B" value={student.dob} />
          <Row label="Gender" value={student.gender} />
          <Row label="Address" value={student.address} />
          <Row label="Permanent Address" value={student.permanentAddress} />
          <Row label="Contact #" value={student.contactNumber} />
          <Row label="Class / Program" value={student.programOrClass} />
          <Row label="Section" value={student.section} />
          <Row label="Session / Batch" value={student.sessionBatch} />
        </tbody>
      </table>

      {/* Conditional Previous Academic Record (FSc / ICS / DIT) */}
      {hasPrevAcademics && (
        <>
          <div className="bg-slate-200 text-slate-900 text-center py-1 text-xs font-bold uppercase border-x border-slate-300">
            Previous Academic Record
          </div>
          <table className="w-full border-collapse border-x border-slate-300">
            <tbody>
              <Row label="Board / Previous School" value={student.previousAcademics.boardOrSchool} />
              <Row label="Passing Year" value={student.previousAcademics.passingYear} />
              <Row label="Roll Number" value={student.previousAcademics.rollNumber} />
              <Row
                label="Marks (Obtained / Total)"
                value={
                  student.previousAcademics.obtainedMarks
                    ? `${student.previousAcademics.obtainedMarks} / ${student.previousAcademics.totalMarks || '—'}`
                    : ''
                }
              />
            </tbody>
          </table>
        </>
      )}

      {/* Father / Guardian Information */}
      <div className="bg-slate-200 text-slate-900 text-center py-1 text-xs font-bold uppercase border-x border-slate-300">
        Father / Guardian Information
      </div>
      <table className="w-full border-collapse border-x border-slate-300">
        <tbody>
          <Row label="Name" value={student.guardian?.name} />
          <Row label="F/Name" value={student.guardian?.fatherName} />
          <Row label="Relation" value={student.guardian?.relation} />
          <Row label="Contact #" value={student.guardian?.contactNumber} />
          <Row label="Gender" value={student.guardian?.gender} />
          <Row label="N.I.C / CNIC" value={student.guardian?.cnic} />
          <Row label="Address" value={student.guardian?.address} />
          <Row label="Occupation" value={student.guardian?.occupation} />
        </tbody>
      </table>

      {/* For Office Use */}
      <div className="bg-slate-200 text-slate-900 text-center py-1 text-xs font-bold uppercase border-x border-slate-300">
        For Office Use
      </div>
      <table className="w-full border-collapse border border-slate-300 text-xs">
        <tbody>
          <tr className="border-b border-slate-300">
            <td className="bg-slate-50 px-3 py-1.5 font-semibold border-r border-slate-300 w-1/6">
              Reg #
            </td>
            <td className="px-3 py-1.5 border-r border-slate-300 w-2/6 font-bold">
              {student.officeUse?.regNumber}
            </td>
            <td className="bg-slate-50 px-3 py-1.5 font-semibold border-r border-slate-300 w-1/6">
              Certificate #
            </td>
            <td className="px-3 py-1.5 w-2/6">{student.officeUse?.certificateNumber || 'N/A'}</td>
          </tr>
          <tr>
            <td className="bg-slate-50 px-3 py-1.5 font-semibold border-r border-slate-300">
              File #
            </td>
            <td className="px-3 py-1.5 border-r border-slate-300">
              {student.officeUse?.fileNumber || 'N/A'}
            </td>
            <td className="bg-slate-50 px-3 py-1.5 font-semibold border-r border-slate-300">
              Admission Date
            </td>
            <td className="px-3 py-1.5">{student.officeUse?.admissionDate}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-8 pt-4 flex items-center justify-between text-xs text-slate-600">
        <span className="border-t border-slate-400 pt-1 px-4">Guardian Signature</span>
        <span className="border-t border-slate-400 pt-1 px-4">Principal / Admin Signature</span>
      </div>
    </div>
  );
};

export default AdmissionPrintSheet;