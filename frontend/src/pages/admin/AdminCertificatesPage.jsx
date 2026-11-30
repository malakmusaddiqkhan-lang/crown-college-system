import React, { useCallback, useEffect, useState } from 'react';
import { Award, Printer, Trash2 } from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import CollegeLogo from '../../components/common/CollegeLogo';
import axiosClient from '../../api/axiosClient';
import { COLLEGE_INFO } from '../../constants/collegeInfo';
import { ADMIN_NAV, ADMIN_SIDEBAR_NAV } from './AdminDashboard';

const CERT_TYPES = [
  'Character Certificate',
  'Sports Certificate',
  'Student of the Year',
  'Teacher of the Year',
  'Merit / Achievement Certificate',
];

const AdminCertificatesPage = () => {
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);

  const [certificateType, setCertificateType] = useState('Character Certificate');
  const [recipientRole, setRecipientRole] = useState('Student');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [parentOrGuardianName, setParentOrGuardianName] = useState('');
  const [regNumberOrId, setRegNumberOrId] = useState('');
  const [programOrDepartment, setProgramOrDepartment] = useState('');
  const [wing, setWing] = useState('');
  const [eventOrHighlight, setEventOrHighlight] = useState('');
  const [conductOrRemarks, setConductOrRemarks] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [activeCert, setActiveCert] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/certificates');
      const st = res.data?.students || [];
      const tc = res.data?.teachers || [];
      const certs = res.data?.certificates || [];
      setStudents(st);
      setTeachers(tc);
      setCertificates(certs);
      if (certs.length > 0 && !activeCert) {
        setActiveCert(certs[0]);
      }
    } catch (err) {
      console.error('Load certificates error:', err);
    } finally {
      setLoading(false);
    }
  }, [activeCert]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Switch recipient role automatically for Teacher of the Year
  useEffect(() => {
    if (certificateType === 'Teacher of the Year') {
      setRecipientRole('Teacher');
    } else if (
      certificateType === 'Character Certificate' ||
      certificateType === 'Sports Certificate' ||
      certificateType === 'Student of the Year'
    ) {
      setRecipientRole('Student');
    }
  }, [certificateType]);

  function handleSelectPerson(id) {
    setSelectedPersonId(id);
    const pool = recipientRole === 'Teacher' ? teachers : students;
    const match = pool.find((p) => String(p.id) === String(id));
    if (!match) return;
    setRecipientName(match.fullName || '');
    setParentOrGuardianName(match.fatherOrGuardian || '');
    setRegNumberOrId(match.regNumber || '');
    setProgramOrDepartment(match.programOrClass || '');
    setWing(match.wing || '');
  }

  async function handleIssueCertificate(e) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await axiosClient.post('/certificates', {
        certificateType,
        recipientRole,
        recipientName,
        parentOrGuardianName,
        regNumberOrId,
        programOrDepartment,
        wing,
        eventOrHighlight,
        conductOrRemarks,
        issueDate,
      });
      const created = res.data?.certificate || null;
      setBanner({
        type: 'success',
        text: res.data?.message || 'Certificate issued successfully.',
      });
      if (created) setActiveCert(created);
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to issue certificate.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/certificates/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'Certificate deleted.' });
      if (activeCert?._id === id) setActiveCert(null);
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete certificate.',
      });
    }
  }

  const candidateList = recipientRole === 'Teacher' ? teachers : students;

  return (
    <PortalLayout
      title="Admin — College Certificates"
      navItems={ADMIN_NAV}
      sidebarItems={ADMIN_SIDEBAR_NAV}
    >
      <div className="space-y-6">
        {banner && (
          <div
            className={`no-print rounded-xl px-4 py-3 text-xs sm:text-sm font-medium border ${
              banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            {banner.text}
          </div>
        )}

        <form
          onSubmit={handleIssueCertificate}
          className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-blue-950" />
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Issue Official College Certificate
                </h2>
                <p className="text-xs text-slate-500">
                  Character Certificate, Sports Certificate, Student of the Year, Teacher of the Year &amp; more.
                </p>
              </div>
            </div>
            {activeCert && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                <Printer size={15} />
                <span>Print Certificate</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Certificate Type *</label>
              <select
                value={certificateType}
                onChange={(e) => setCertificateType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
              >
                {CERT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Recipient Category</label>
              <select
                value={recipientRole}
                onChange={(e) => {
                  setRecipientRole(e.target.value);
                  setSelectedPersonId('');
                }}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
              >
                <option value="Student">Student</option>
                <option value="Teacher">Teacher / Staff</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Quick Fill from {recipientRole}s
              </label>
              <select
                value={selectedPersonId}
                onChange={(e) => handleSelectPerson(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
              >
                <option value="">-- Select to Auto-Fill --</option>
                {candidateList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.regNumber ? `${p.regNumber} — ` : ''}
                    {p.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Issue Date *</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Recipient Full Name *</label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Father / Guardian Name
              </label>
              <input
                type="text"
                value={parentOrGuardianName}
                onChange={(e) => setParentOrGuardianName(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reg # / Staff ID</label>
              <input
                type="text"
                value={regNumberOrId}
                onChange={(e) => setRegNumberOrId(e.target.value)}
                placeholder="e.g. CCS-1001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Class / Program / Department
              </label>
              <input
                type="text"
                value={programOrDepartment}
                onChange={(e) => setProgramOrDepartment(e.target.value)}
                placeholder="e.g. FSc Pre-Medical / Physics Dept"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Sport / Award / Event Highlight
              </label>
              <input
                type="text"
                value={eventOrHighlight}
                onChange={(e) => setEventOrHighlight(e.target.value)}
                placeholder="e.g. 1st Position Cricket / Session 2026"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Character / Conduct Remarks
              </label>
              <input
                type="text"
                value={conductOrRemarks}
                onChange={(e) => setConductOrRemarks(e.target.value)}
                placeholder="e.g. Exemplary moral character and discipline"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto rounded-lg bg-blue-950 hover:bg-blue-900 text-white px-5 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-60"
              >
                {saving ? 'Issuing...' : 'Generate & Issue Certificate'}
              </button>
            </div>
          </div>
        </form>

        {/* Printable Certificate Preview */}
        {activeCert && (
          <div className="bg-white rounded-xl border-4 border-double border-blue-950 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-300 pb-4">
              <CollegeLogo size="lg" />
              <div className="text-right text-xs text-slate-600 space-y-0.5">
                <p>
                  Cert No: <span className="font-mono font-bold text-blue-950">{activeCert.certNumber}</span>
                </p>
                <p>
                  Issue Date: <span className="font-semibold text-slate-900">{activeCert.issueDate}</span>
                </p>
              </div>
            </div>

            <div className="text-center space-y-1">
              <p className="text-xs uppercase tracking-widest font-bold text-amber-700">
                Official Certificate of Recognition
              </p>
              <h3 className="text-xl sm:text-2xl font-extrabold text-blue-950 underline decoration-amber-500 underline-offset-4">
                {activeCert.certificateType}
              </h3>
            </div>

            <p className="text-sm text-slate-800 leading-relaxed text-center max-w-3xl mx-auto">
              This is to certify that{' '}
              <span className="font-extrabold text-blue-950">{activeCert.recipientName}</span>
              {activeCert.parentOrGuardianName
                ? ` (${activeCert.recipientRole === 'Student' ? 'S/O or D/O' : 'Guardian'}: ${activeCert.parentOrGuardianName})`
                : ''}
              {activeCert.regNumberOrId ? `, bearing ID/Reg # ${activeCert.regNumberOrId}` : ''}
              {activeCert.programOrDepartment ? `, of ${activeCert.programOrDepartment}` : ''}, has
              been awarded the <strong>{activeCert.certificateType}</strong> by{' '}
              <strong>{COLLEGE_INFO.name}</strong>
              {activeCert.eventOrHighlight ? ` for ${activeCert.eventOrHighlight}` : ''}.{' '}
              {activeCert.conductOrRemarks ||
                'Their conduct, dedication, and commitment to excellence are commendable.'}
            </p>

            <div className="pt-8 flex flex-wrap items-end justify-between gap-6 text-xs text-slate-700">
              <div className="border-t border-slate-400 pt-1 px-6 text-center font-semibold">
                Registrar / Controller
              </div>
              <div className="border-t border-slate-400 pt-1 px-6 text-center font-semibold">
                Principal, {COLLEGE_INFO.name}
              </div>
            </div>
          </div>
        )}

        {/* Issued Certificates History */}
        <div className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Issued Certificates ({certificates.length})
          </h3>
          {loading ? (
            <p className="text-xs text-slate-500">Loading certificates...</p>
          ) : certificates.length === 0 ? (
            <p className="text-xs text-slate-500">No certificates issued yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b text-slate-700">
                    <th className="py-2 px-2.5">Cert #</th>
                    <th className="py-2 px-2.5">Type</th>
                    <th className="py-2 px-2.5">Recipient</th>
                    <th className="py-2 px-2.5">Program / Dept</th>
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {certificates.map((c) => (
                    <tr key={c._id}>
                      <td className="py-2 px-2.5 font-mono font-semibold">{c.certNumber}</td>
                      <td className="py-2 px-2.5 font-bold text-blue-950">{c.certificateType}</td>
                      <td className="py-2 px-2.5">{c.recipientName}</td>
                      <td className="py-2 px-2.5">{c.programOrDepartment || '—'}</td>
                      <td className="py-2 px-2.5">{c.issueDate}</td>
                      <td className="py-2 px-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveCert(c)}
                          className="rounded border border-blue-200 bg-blue-50 text-blue-900 px-2 py-1 text-[11px] font-semibold"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c._id)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 text-rose-700 px-2 py-1 text-[11px] font-semibold"
                        >
                          <Trash2 size={11} /> Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
};

export default AdminCertificatesPage;