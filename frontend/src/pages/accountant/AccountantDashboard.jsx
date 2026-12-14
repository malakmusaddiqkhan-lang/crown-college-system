import React, { useCallback, useEffect, useMemo, useState } from 'react';
import PortalLayout from '../../components/layout/PortalLayout';
import { useAuth } from '../../context/AuthContext';
import axiosClient from '../../api/axiosClient';
import { ACADEMIC_WINGS, PROGRAMS_BY_WING } from '../../constants/academics';

const EXPENSE_CATEGORIES = [
  'Utilities & Electricity',
  'Campus Maintenance & Repairs',
  'Lab, Library & Academic Supplies',
  'Stationery, Janitorial & Hygiene',
  'Transport & Fleet',
  'Daily routine',
  'RENT',
  'Guest',
  'Marketing, Events & Miscellaneous',
];
const FEE_HEAD_CATEGORIES = [
  'Tuition',
  'Admission',
  'Registration/Prospectus',
  'Security',
  'Lab/Computer',
  'Exam',
  'Transport',
  'Stationery/Books',
  'Other',
];

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'JazzCash/Easypaisa', 'Cheque'];

const PROGRAM_INFO = {
  school: { label: 'School', badge: 'School' },
  fsc: { label: 'College / FSc', badge: 'College / FSc' },
  dit: { label: 'DIT', badge: 'DIT' },
  bpharm: { label: 'Pharm-B', badge: 'Pharm-B' },
};

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function currentMonthStr() {
  return todayStr().slice(0, 7);
}

function formatRs(num) {
  const val = Number(num) || 0;
  return `Rs. ${val.toLocaleString('en-PK')}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename, headers, rows) {
  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function statusBadgeStyle(status) {
  switch (status) {
    case 'Paid':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Partial':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Overdue':
      return 'bg-red-100 text-red-800 border-red-200';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-200';
  }
}

function inferProgramBucket({ wing = '', programOrClass = '', title = '', scope = '' } = {}) {
  const cleanScope = String(scope || '').trim().toLowerCase();
  if (['school', 'fsc', 'dit', 'bpharm'].includes(cleanScope)) {
    return cleanScope;
  }

  const combined = `${String(programOrClass || '')} ${String(wing || '')} ${String(title || '')}`.toLowerCase();

  if (
    /\bpharm[\s-]?b\b/.test(combined) ||
    /\bb[\s.-]?pharm(?:acy)?\b/.test(combined) ||
    combined.includes('[bpharm]') ||
    combined.includes('[pharm-b]') ||
    combined.includes('[pharmacy]')
  ) {
    return 'bpharm';
  }

  if (
    /\bd\.?i\.?t\.?\b/.test(combined) ||
    combined.includes('diploma in it') ||
    combined.includes('[dit]')
  ) {
    return 'dit';
  }

  if (
    combined.includes('fsc') ||
    combined.includes('pre-medical') ||
    combined.includes('pre-engineering') ||
    combined.includes('ics') ||
    combined.includes('intermediate') ||
    combined.includes('college') ||
    combined.includes('[fsc]') ||
    combined.includes('[college]')
  ) {
    return 'fsc';
  }

  return 'school';
}

function normalizeWhatsAppPhone(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.length === 10 && digits.startsWith('3')) {
    digits = `92${digits}`;
  }
  return digits;
}

function buildChallanWhatsAppPayload({ challan, student }) {
  const rawPhone =
    student?.guardianPhone ||
    student?.guardian?.contactNumber ||
    student?.contactNumber ||
    challan?.guardianPhone ||
    '';
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);

  const itemsText =
    Array.isArray(challan?.lineItems) && challan.lineItems.length > 0
      ? challan.lineItems
          .map((li) => `• ${li.label}: ${formatRs(li.amount)}`)
          .join('\n')
      : '• Fee Charges as per Challan';

  const lines = [
    `*Crown College of Sciences — Fee Challan Notice*`,
    `Dear ${student?.guardianName || 'Guardian'},`,
    `A fee challan has been generated for *${challan?.studentName || student?.fullName || 'Student'}*.`,
    ``,
    `*Challan #:* ${challan?.challanNumber || 'N/A'}`,
    `*Reg #:* ${challan?.regNumber || student?.regNumber || 'N/A'}`,
    `*Class / Program:* ${challan?.programOrClass || student?.programOrClass || '—'}`,
    `*Billing Plan:* ${challan?.billingPlan || 'Monthly'} (${challan?.billingPeriod || ''})`,
    ``,
    `*Fee Breakdown:*`,
    itemsText,
    Number(challan?.previousArrears) > 0
      ? `• Previous Arrears: ${formatRs(challan.previousArrears)}`
      : null,
    Number(challan?.discountAmount) > 0
      ? `• Discount / Scholarship: -${formatRs(challan.discountAmount)}`
      : null,
    `*Net Payable:* ${formatRs(challan?.netPayable)}`,
    `*Balance Due:* ${formatRs(challan?.balanceDue ?? challan?.netPayable)}`,
    `*Due Date:* ${challan?.dueDate || todayStr()}`,
    ``,
    `Please submit the fee on or before the due date. Thank you.`,
  ].filter(Boolean);

  const message = lines.join('\n');
  const whatsappUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  return {
    rawPhone,
    normalizedPhone,
    message,
    whatsappUrl,
    studentName: challan?.studentName || student?.fullName || 'Student',
    challanNumber: challan?.challanNumber || '',
  };
}

export default function AccountantDashboard() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr());
  const [banner, setBanner] = useState(null);

  // Overview state
  const [overview, setOverview] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  // Challans & Students state
  const [students, setStudents] = useState([]);
  const [challans, setChallans] = useState([]);
  const [loadingChallans, setLoadingChallans] = useState(false);
  const [challanCategoryTab, setChallanCategoryTab] = useState('ALL'); // ALL | school | fsc | dit | bpharm
  const [challanFilterStatus, setChallanFilterStatus] = useState('ALL');
  const [challanFilterPlan, setChallanFilterPlan] = useState('ALL');
  const [challanSearch, setChallanSearch] = useState('');

  // Create Challan form state
  const [challanMode, setChallanMode] = useState('single'); // single | bulk
  const [studentProgramFilter, setStudentProgramFilter] = useState('ALL'); // ALL | school | fsc | dit | bpharm
  const [studentUserId, setStudentUserId] = useState('');
  const [challanProgramBucket, setChallanProgramBucket] = useState('fsc');
  const [targetWing, setTargetWing] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [targetSection, setTargetSection] = useState('');
  const [billingPlan, setBillingPlan] = useState('Monthly');
  const [billingPeriod, setBillingPeriod] = useState(currentMonthStr());
  const [installmentLabel, setInstallmentLabel] = useState('');
  const [issueDate, setIssueDate] = useState(todayStr());
  const [dueDate, setDueDate] = useState(todayStr());
  const [lineItems, setLineItems] = useState([
    { label: 'Monthly Fee', category: 'Tuition', amount: 3500 },
    { label: 'Annual Fee', category: 'Other', amount: 0 },
  ]);
  const [previousArrears, setPreviousArrears] = useState(0);
  const [autoCarryForwardDues, setAutoCarryForwardDues] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountReason, setDiscountReason] = useState('');
  const [challanRemarks, setChallanRemarks] = useState('');
  const [autoOpenWhatsApp, setAutoOpenWhatsApp] = useState(true);
  const [latestChallanWhatsApp, setLatestChallanWhatsApp] = useState(null);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [submittingChallan, setSubmittingChallan] = useState(false);

  // Record Payment modal state
  const [payingChallan, setPayingChallan] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');
  const [payReceiptNo, setPayReceiptNo] = useState('');
  const [payDate, setPayDate] = useState(todayStr());
  const [payNote, setPayNote] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  // Print Challan / Receipt modal state
  const [printChallan, setPrintChallan] = useState(null);

  // Expenses state across school | fsc | dit | bpharm
  const [expenses, setExpenses] = useState([]);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [expenseFilterCategory, setExpenseFilterCategory] = useState('ALL');
  const [expenseSearch, setExpenseSearch] = useState('');
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expTitle, setExpTitle] = useState('');
  const [expVendor, setExpVendor] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayStr());
  const [expMethod, setExpMethod] = useState('Cash');
  const [expReceiptRef, setExpReceiptRef] = useState('');
  const [expDescription, setExpDescription] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  // Salaries state
  const [payPeriod, setPayPeriod] = useState(currentMonthStr());
  const [salaryRoster, setSalaryRoster] = useState([]);
  const [loadingSalaries, setLoadingSalaries] = useState(false);
  const [salarySearch, setSalarySearch] = useState('');
  const [savingSalaryId, setSavingSalaryId] = useState(null);

  const isExpenseTab = [
    'school-expenses',
    'college-expenses',
    'dit-expenses',
    'bpharm-expenses',
    'expenses',
  ].includes(activeTab);

  const currentExpenseScope = useMemo(() => {
    if (activeTab === 'college-expenses') return 'fsc';
    if (activeTab === 'dit-expenses') return 'dit';
    if (activeTab === 'bpharm-expenses') return 'bpharm';
    return 'school';
  }, [activeTab]);

  const currentExpenseLabel = useMemo(() => {
    const names = {
      school: 'School Expense',
      fsc: 'College / FSc Expense',
      dit: 'DIT Expense',
      bpharm: 'Pharm-B Expense',
    };
    return names[currentExpenseScope] || 'School Expense';
  }, [currentExpenseScope]);

  const selectableStudents = useMemo(() => {
    if (studentProgramFilter === 'ALL') return students;
    return students.filter(
      (s) =>
        (s.programBucket ||
          inferProgramBucket({ wing: s.wing, programOrClass: s.programOrClass })) ===
        studentProgramFilter
    );
  }, [students, studentProgramFilter]);

  useEffect(() => {
    if (challanMode !== 'single' || selectableStudents.length === 0) return;
    const stillExists = selectableStudents.some(
      (s) => String(s.studentUserId) === String(studentUserId)
    );
    if (!stillExists) {
      setStudentUserId(String(selectableStudents[0].studentUserId));
    }
  }, [challanMode, selectableStudents, studentUserId]);

  useEffect(() => {
    if (challanMode !== 'single') return;
    const selected = students.find((s) => String(s.studentUserId) === String(studentUserId));
    if (selected) {
      setChallanProgramBucket(
        selected.programBucket ||
          inferProgramBucket({ wing: selected.wing, programOrClass: selected.programOrClass })
      );
    }
  }, [challanMode, studentUserId, students]);

  const allClassOptions = useMemo(() => {
    if (targetWing && PROGRAMS_BY_WING[targetWing]) {
      return PROGRAMS_BY_WING[targetWing];
    }
    const base = Object.values(PROGRAMS_BY_WING).flat();
    return Array.from(new Set([...base, 'DIT', 'Pharm-B']));
  }, [targetWing]);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await axiosClient.get('/accountant/overview', {
        params: { month: selectedMonth },
      });
      setOverview(res.data);
    } catch (err) {
      console.error('Overview error:', err);
    } finally {
      setLoadingOverview(false);
    }
  }, [selectedMonth]);

  const loadChallansAndStudents = useCallback(async () => {
    setLoadingChallans(true);
    try {
      const [chRes, stRes] = await Promise.all([
        axiosClient.get('/accountant/challans', {
          params: {
            status: challanFilterStatus,
            billingPlan: challanFilterPlan,
            search: challanSearch,
          },
        }),
        axiosClient.get('/accountant/students'),
      ]);
      setChallans(chRes.data?.challans || []);
      const stList = stRes.data?.students || [];
      setStudents(stList);
      if (stList.length > 0) {
        setStudentUserId((prev) => prev || String(stList[0].studentUserId));
      }
    } catch (err) {
      console.error('Challans load error:', err);
    } finally {
      setLoadingChallans(false);
    }
  }, [challanFilterStatus, challanFilterPlan, challanSearch]);

  const loadExpenses = useCallback(async () => {
    setLoadingExpenses(true);
    try {
      const res = await axiosClient.get('/accountant/expenses', {
        params: {
          category: expenseFilterCategory,
          search: expenseSearch,
        },
      });
      setExpenses(res.data?.expenses || []);
    } catch (err) {
      console.error('Expenses load error:', err);
    } finally {
      setLoadingExpenses(false);
    }
  }, [expenseFilterCategory, expenseSearch]);

  const loadSalaries = useCallback(async () => {
    setLoadingSalaries(true);
    try {
      const res = await axiosClient.get('/accountant/salaries', {
        params: { payPeriod },
      });
      setSalaryRoster(res.data?.roster || []);
    } catch (err) {
      console.error('Salaries load error:', err);
    } finally {
      setLoadingSalaries(false);
    }
  }, [payPeriod]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'challans' || activeTab === 'overview') {
      loadChallansAndStudents();
    }
  }, [activeTab, loadChallansAndStudents]);

  useEffect(() => {
    if (isExpenseTab || activeTab === 'overview') {
      loadExpenses();
    }
  }, [isExpenseTab, activeTab, loadExpenses]);

  useEffect(() => {
    if (activeTab === 'salaries' || activeTab === 'overview') {
      loadSalaries();
    }
  }, [activeTab, loadSalaries]);

  function applyBillingPlanPreset(plan) {
    setBillingPlan(plan);
    if (plan === 'Monthly') {
      setBillingPeriod(currentMonthStr());
      setInstallmentLabel('');
      setLineItems([
        { label: 'Monthly Fee', category: 'Tuition', amount: 3500 },
        { label: 'Annual Fee', category: 'Other', amount: 0 },
      ]);
    } else if (plan === 'Installment') {
      setBillingPeriod(`${currentMonthStr()} - Installment 1`);
      setInstallmentLabel('Installment 1 of 3');
      setLineItems([
        { label: 'Term / Session Fee (Installment 1)', category: 'Tuition', amount: 6000 },
        { label: 'Lab / Practical Charges', category: 'Lab/Computer', amount: 1000 },
      ]);
    } else if (plan === 'Annual') {
      setBillingPeriod('Session 2026-2027 (Annual)');
      setInstallmentLabel('Annual Lump-Sum');
      setLineItems([
        { label: 'Annual Tuition & Academic Fee', category: 'Tuition', amount: 36000 },
        { label: 'Annual Examination & Library Fee', category: 'Exam', amount: 2500 },
      ]);
    } else if (plan === 'Admission') {
      setBillingPeriod(`Admission ${todayStr().slice(0, 4)}`);
      setInstallmentLabel('Newcomer Admission Package');
      setLineItems([
        { label: 'Admission Fee', category: 'Admission', amount: 5000 },
        { label: 'Prospectus & Registration Fee', category: 'Registration/Prospectus', amount: 1000 },
        { label: 'Refundable Security Deposit', category: 'Security', amount: 2000 },
        { label: 'Monthly Fee', category: 'Tuition', amount: 3500 },
        { label: 'Annual Fee', category: 'Other', amount: 0 },
      ]);
    }
  }

  function addLineItem() {
    setLineItems((prev) => [...prev, { label: '', category: 'Other', amount: 0 }]);
  }

  function updateLineItem(idx, field, value) {
    setLineItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function removeLineItem(idx) {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  const draftChallanSummary = useMemo(() => {
    const itemsTotal = lineItems.reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const arrears = Number(previousArrears) || 0;
    const discount = Number(discountAmount) || 0;
    const gross = Math.max(0, itemsTotal + arrears);
    const net = Math.max(0, gross - discount);
    return { itemsTotal, arrears, discount, gross, net };
  }, [lineItems, previousArrears, discountAmount]);

  const filteredChallans = useMemo(() => {
    if (challanCategoryTab === 'ALL') return challans;
    return challans.filter(
      (c) =>
        (c.programBucket ||
          inferProgramBucket({ wing: c.wing, programOrClass: c.programOrClass })) ===
        challanCategoryTab
    );
  }, [challans, challanCategoryTab]);

  function openWhatsAppForChallan(challan) {
    const matchedStudent =
      students.find((s) => String(s.studentUserId) === String(challan?.studentUser)) ||
      students.find((s) => String(s.studentUserId) === String(studentUserId)) ||
      null;
    const payload = buildChallanWhatsAppPayload({ challan, student: matchedStudent });
    setLatestChallanWhatsApp(payload);
    setCopiedWhatsApp(false);
    if (payload.whatsappUrl) {
      window.open(payload.whatsappUrl, '_blank', 'noopener,noreferrer');
    }
  }

  async function handleCopyWhatsAppMessage(text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2000);
    } catch {
      setCopiedWhatsApp(false);
    }
  }

  async function handleCreateChallan(e) {
    e.preventDefault();
    setSubmittingChallan(true);
    setBanner(null);
    try {
      const fallbackProgramByBucket = {
        school: targetClass || 'School',
        fsc: targetClass || 'FSc',
        dit: targetClass || 'DIT',
        bpharm: targetClass || 'Pharm-B',
      };
      const effectiveProgram =
        targetClass ||
        (challanMode === 'bulk' ? fallbackProgramByBucket[challanProgramBucket] || '' : '');

      const res = await axiosClient.post('/accountant/challans', {
        mode: challanMode,
        studentUserId,
        wing: targetWing,
        programOrClass: effectiveProgram,
        programBucket: challanProgramBucket,
        section: targetSection,
        billingPlan,
        billingPeriod,
        installmentLabel,
        issueDate,
        dueDate,
        lineItems,
        previousArrears: Number(previousArrears) || 0,
        autoCarryForwardDues,
        discountAmount: Number(discountAmount) || 0,
        discountReason,
        remarks: challanRemarks,
      });
      setBanner({ type: 'success', text: res.data?.message || 'Challan generated.' });

      const createdList = res.data?.challans || [];
      if (challanMode === 'single' && createdList.length === 1) {
        const matchedStudent =
          students.find((s) => String(s.studentUserId) === String(studentUserId)) || null;
        const waPayload = buildChallanWhatsAppPayload({
          challan: createdList[0],
          student: matchedStudent,
        });
        setLatestChallanWhatsApp(waPayload);
        setCopiedWhatsApp(false);
        if (autoOpenWhatsApp && waPayload.whatsappUrl) {
          window.open(waPayload.whatsappUrl, '_blank', 'noopener,noreferrer');
        }
      }

      await Promise.all([loadChallansAndStudents(), loadOverview()]);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to generate fee challan.',
      });
    } finally {
      setSubmittingChallan(false);
    }
  }

  function openPaymentModal(ch) {
    setPayingChallan(ch);
    setPayAmount(String(ch.balanceDue || ''));
    setPayMethod('Cash');
    setPayReceiptNo(`RCPT-${Date.now().toString().slice(-6)}`);
    setPayDate(todayStr());
    setPayNote('');
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!payingChallan) return;
    setSavingPayment(true);
    setBanner(null);
    try {
      const res = await axiosClient.post(`/accountant/challans/${payingChallan._id}/pay`, {
        amount: Number(payAmount),
        method: payMethod,
        receiptNumber: payReceiptNo,
        paidOn: payDate,
        referenceNote: payNote,
      });
      setBanner({ type: 'success', text: res.data?.message || 'Payment recorded.' });
      setPayingChallan(null);
      await Promise.all([loadChallansAndStudents(), loadOverview()]);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to record payment.',
      });
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleDeleteChallan(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/accountant/challans/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'Challan deleted.' });
      await Promise.all([loadChallansAndStudents(), loadOverview()]);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete challan.',
      });
    }
  }

  async function handleCreateExpense(e) {
    e.preventDefault();
    setSavingExpense(true);
    setBanner(null);
    try {
      const scopeTagMap = {
        school: '[School]',
        fsc: '[College/FSc]',
        dit: '[DIT]',
        bpharm: '[Pharm-B]',
      };
      const scopeTag = scopeTagMap[currentExpenseScope] || '[School]';
      const trimmedTitle = expTitle.trim();
      const formattedTitle = trimmedTitle.toLowerCase().startsWith(scopeTag.toLowerCase())
        ? trimmedTitle
        : `${scopeTag} ${trimmedTitle}`;

      const res = await axiosClient.post('/accountant/expenses', {
        scope: currentExpenseScope,
        category: expCategory,
        title: formattedTitle,
        vendorOrPayee: expVendor,
        amount: Number(expAmount),
        expenseDate: expDate,
        paymentMethod: expMethod,
        receiptRef: expReceiptRef,
        description: expDescription,
      });
      setBanner({
        type: 'success',
        text: res.data?.message || `${currentExpenseLabel} recorded.`,
      });
      setExpTitle('');
      setExpVendor('');
      setExpAmount('');
      setExpReceiptRef('');
      setExpDescription('');
      await Promise.all([loadExpenses(), loadOverview()]);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || `Failed to save ${currentExpenseLabel.toLowerCase()}.`,
      });
    } finally {
      setSavingExpense(false);
    }
  }

  async function handleDeleteExpense(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/accountant/expenses/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'Expense deleted.' });
      await Promise.all([loadExpenses(), loadOverview()]);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete expense.',
      });
    }
  }

  function updateSalaryRowField(staffUserId, field, value) {
    setSalaryRoster((prev) =>
      prev.map((row) => {
        if (String(row.staffUserId) !== String(staffUserId)) return row;
        const updated = { ...row, [field]: value };
        const base = Number(updated.baseSalary) || 0;
        const allow = Number(updated.allowances) || 0;
        const ded = Number(updated.deductions) || 0;
        const paid = Number(updated.paidAmount) || 0;
        const net = Math.max(0, base + allow - ded);
        const bal = Math.max(0, net - paid);
        let status = 'Pending';
        if (net === 0 || bal <= 0) status = 'Paid';
        else if (paid > 0) status = 'Partial';
        return { ...updated, netSalary: net, balanceDue: bal, status };
      })
    );
  }

  async function handleSaveSalaryRow(row) {
    const rowKey = String(
    row.staffKey || row.staffProfileId || row.staffUserId || ''
  );
  setSavingSalaryId(rowKey);
  setBanner(null);
  try {
    const res = await axiosClient.put('/accountant/salaries', {
      staffUserId: row.staffUserId || null,
      staffProfileId: row.staffProfileId || null,
      payPeriod,
      baseSalary: Number(row.baseSalary) || 0,
      allowances: Number(row.allowances) || 0,
      deductions: Number(row.deductions) || 0,
      paidAmount: Number(row.paidAmount) || 0,
      paymentDate:
        row.paymentDate || (Number(row.paidAmount) > 0 ? todayStr() : ''),
      paymentMethod: row.paymentMethod || 'Cash',
      remarks: row.remarks || '',
    });
      setBanner({ type: 'success', text: res.data?.message || 'Salary saved.' });
      await Promise.all([loadSalaries(), loadOverview()]);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save salary record.',
      });
    } finally {
      setSavingSalaryId(null);
    }
  }

  const filteredSalaries = useMemo(() => {
    if (!salarySearch.trim()) return salaryRoster;
    const q = salarySearch.trim().toLowerCase();
    return salaryRoster.filter(
      (r) =>
        r.staffName.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        r.designation.toLowerCase().includes(q) ||
        r.staffRole.toLowerCase().includes(q)
    );
  }, [salaryRoster, salarySearch]);

  const scopedExpenses = useMemo(() => {
    return expenses.filter((exp) => {
      const expScope = inferProgramBucket({ scope: exp.scope, title: exp.title });
      return expScope === currentExpenseScope;
    });
  }, [expenses, currentExpenseScope]);

  const visibleScopedExpenses = useMemo(() => {
    const q = expenseSearch.trim().toLowerCase();
    return scopedExpenses.filter((exp) => {
      if (expenseFilterCategory !== 'ALL' && exp.category !== expenseFilterCategory) {
        return false;
      }
      if (!q) return true;
      return [exp.voucherNumber, exp.title, exp.vendorOrPayee, exp.category, exp.receiptRef]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [scopedExpenses, expenseFilterCategory, expenseSearch]);

  function handleDownloadCategoryExpenses(targetCategory) {
    const q = expenseSearch.trim().toLowerCase();
    const matching = scopedExpenses.filter((exp) => {
      if (exp.category !== targetCategory) return false;
      if (!q) return true;
      return [exp.voucherNumber, exp.title, exp.vendorOrPayee, exp.category, exp.receiptRef]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });

    if (matching.length === 0) {
      setBanner({
        type: 'error',
        text: `No ${targetCategory} records found under ${currentExpenseLabel} to download.`,
      });
      return;
    }

    const headers = [
      'Voucher Number',
      'Date',
      'Scope',
      'Category',
      'Title',
      'Vendor / Payee',
      'Payment Method',
      'Bill / Voucher Ref',
      'Amount (Rs.)',
      'Notes',
    ];

    const rows = matching.map((exp) => [
      exp.voucherNumber || '',
      exp.expenseDate || '',
      currentExpenseLabel,
      exp.category || targetCategory,
      exp.title || '',
      exp.vendorOrPayee || '',
      exp.paymentMethod || '',
      exp.receiptRef || '',
      Number(exp.amount) || 0,
      exp.description || '',
    ]);

    const safeScope = currentExpenseScope.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    const safeCat = targetCategory.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    triggerCsvDownload(`expenses-${safeScope}-${safeCat}-${todayStr()}.csv`, headers, rows);
  }

  const kpis = overview?.kpis || {
    totalCollectedRevenue: 0,
    totalStudentDues: 0,
    totalOtherExpenses: 0,
    totalSalaryPaid: 0,
    totalSalaryPending: 0,
    totalExpensesWithPaidSalaries: 0,
    netProfit: 0,
    monthCollected: 0,
    monthExpenses: 0,
    monthSalariesPaid: 0,
    monthNetProfit: 0,
    todayCollection: 0,
    todayCash: 0,
    todayNonCash: 0,
  };

  const revenueByProgram = overview?.revenueByProgram || {
    school: 0,
    fsc: 0,
    dit: 0,
    bpharm: 0,
  };

  const expensesByProgram = overview?.expensesByProgram || {
    school: 0,
    fsc: 0,
    dit: 0,
    bpharm: 0,
  };

  const monthlySeries = overview?.monthlySeries || [];
  const maxChartVal = Math.max(
    1,
    ...monthlySeries.flatMap((m) => [Number(m.revenue) || 0, Number(m.totalExpenses) || 0])
  );

  return (
    <PortalLayout title="Accountant & Finance Management Portal">
      <div className="space-y-5">
        {/* Welcome & Period Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-blue-950">
              Welcome, {user?.fullName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Accountant Portal (<span className="font-mono font-semibold">{user?.username}</span>) — School, College/FSc, DIT & Pharm-B Challans and Expenses, Teacher & Staff Salaries, and Profit/Loss Ledger.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">Analytics Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || currentMonthStr())}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800"
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Finance Overview & Chart' },
            { id: 'challans', label: 'Student Fee Challans' },
            { id: 'school-expenses', label: 'School Expenses' },
            { id: 'college-expenses', label: 'College / FSc Expenses' },
            { id: 'dit-expenses', label: 'DIT Expenses' },
            { id: 'bpharm-expenses', label: 'Pharm-B Expenses' },
            { id: 'salaries', label: 'Teacher & Staff Salaries' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold border transition ${
                activeTab === tab.id || (tab.id === 'school-expenses' && activeTab === 'expenses')
                  ? 'bg-blue-950 text-white border-blue-950'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {banner && (
          <div
            className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-medium border flex items-center justify-between gap-3 ${
              banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-red-50 text-red-900 border-red-200'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-bold opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ================= TAB 1: OVERVIEW & REVENUE VS EXPENSES CHART ================= */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* Main KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Total Collected Revenue
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-700">
                  {formatRs(kpis.totalCollectedRevenue)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Pending Student Dues:{' '}
                  <span className="font-semibold text-amber-700">
                    {formatRs(kpis.totalStudentDues)}
                  </span>
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Total Operating Expenses
                </p>
                <p className="mt-1 text-xl font-bold text-slate-800">
                  {formatRs(kpis.totalOtherExpenses)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Excl. payroll ({selectedMonth}: {formatRs(kpis.monthExpenses)})
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Teacher & Staff Salaries Paid
                </p>
                <p className="mt-1 text-xl font-bold text-blue-900">
                  {formatRs(kpis.totalSalaryPaid)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Pending Payroll:{' '}
                  <span className="font-semibold text-red-700">
                    {formatRs(kpis.totalSalaryPending)}
                  </span>
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Net Profit / Surplus
                </p>
                <p
                  className={`mt-1 text-xl font-bold ${
                    kpis.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatRs(kpis.netProfit)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Total Outflow (Exp + Sal): {formatRs(kpis.totalExpensesWithPaidSalaries)}
                </p>
              </div>
            </div>

            {/* Program-wise Collected Revenue & Expenses Breakdown */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
  <div>
    <h3 className="text-sm sm:text-base font-bold text-slate-800">
      Revenue &amp; Expenses by Program (School, College / FSc, DIT &amp; Pharm-B)
    </h3>
    <p className="text-xs text-slate-500">
      Collected fee revenue (gross) and recorded expenses separated per wing/program alongside overall totals.
    </p>
  </div>
  <div className="flex flex-wrap items-center gap-2">
    <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
      Gross Total Revenue: {formatRs(kpis.grossCollectedRevenue ?? kpis.totalCollectedRevenue ?? 0)}
    </span>
    <span className="text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full">
      Total Expenses + Salaries: {formatRs(kpis.totalExpensesWithPaidSalaries ?? 0)}
    </span>
    <span className="text-xs font-bold text-blue-950 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
      Net After Expenses: {formatRs(kpis.netRevenueAfterExpenses ?? kpis.netProfit ?? 0)}
    </span>
  </div>
</div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { key: 'school', title: 'School' },
                  { key: 'fsc', title: 'College / FSc' },
                  { key: 'dit', title: 'DIT' },
                  { key: 'bpharm', title: 'Pharm-B' },
                ].map((prog) => (
                  <div
                    key={prog.key}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5"
                  >
                    <p className="text-xs font-bold uppercase text-blue-950">{prog.title}</p>
                    <p className="text-xs text-slate-600 flex justify-between">
                      <span>Collected Revenue:</span>
                      <span className="font-bold text-emerald-700">
                        {formatRs(revenueByProgram[prog.key] || 0)}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 flex justify-between">
                      <span>Recorded Expenses:</span>
                      <span className="font-bold text-rose-700">
                        {formatRs(expensesByProgram[prog.key] || 0)}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Today's Cash/Bank + Selected Month Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Today&apos;s Fee Collection ({todayStr()})
                  </p>
                  <p className="text-lg font-bold text-blue-950 mt-0.5">
                    {formatRs(kpis.todayCollection)}
                  </p>
                </div>
                <div className="text-xs text-slate-600 space-y-0.5 text-right">
                  <p>
                    Cash in Hand:{' '}
                    <span className="font-semibold text-slate-800">
                      {formatRs(kpis.todayCash)}
                    </span>
                  </p>
                  <p>
                    Bank / Digital:{' '}
                    <span className="font-semibold text-slate-800">
                      {formatRs(kpis.todayNonCash)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Selected Month ({selectedMonth}) Net
                  </p>
                  <p
                    className={`text-lg font-bold mt-0.5 ${
                      kpis.monthNetProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatRs(kpis.monthNetProfit)}
                  </p>
                </div>
                <div className="text-xs text-slate-600 space-y-0.5 text-right">
                  <p>
                    Collected:{' '}
                    <span className="font-semibold text-emerald-700">
                      {formatRs(kpis.monthCollected)}
                    </span>
                  </p>
                  <p>
                    Expenses + Salaries:{' '}
                    <span className="font-semibold text-red-700">
                      {formatRs((kpis.monthExpenses || 0) + (kpis.monthSalariesPaid || 0))}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Revenue vs Expenses (including Salaries) Chart */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-800">
                    Revenue vs. Total Expenses (School, College/FSc, DIT & Pharm-B Expenses + Salaries)
                  </h3>
                  <p className="text-xs text-slate-500">
                    6-month comparison showing collected fee revenue against combined operating expenses and paid salaries.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-emerald-800">
                    <span className="h-3 w-3 rounded-sm bg-emerald-600 inline-block" /> Revenue
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-rose-800">
                    <span className="h-3 w-3 rounded-sm bg-rose-600 inline-block" /> Total Expenses (Exp + Salaries)
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-blue-900">
                    <span className="h-3 w-3 rounded-sm bg-blue-700 inline-block" /> Salaries Portion
                  </span>
                </div>
              </div>

              {loadingOverview ? (
                <p className="text-sm text-slate-500 py-8 text-center">Loading financial chart...</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-2">
                  {monthlySeries.map((pt) => {
                    const revPct = Math.round(((pt.revenue || 0) / maxChartVal) * 100);
                    const expPct = Math.round(((pt.totalExpenses || 0) / maxChartVal) * 100);
                    const salPct = Math.round(((pt.salariesPaid || 0) / maxChartVal) * 100);
                    return (
                      <div
                        key={pt.month}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between"
                      >
                        <div className="h-36 flex items-end justify-center gap-2 border-b border-slate-200 pb-2">
                          <div
                            title={`Revenue: ${formatRs(pt.revenue)}`}
                            style={{ height: `${Math.max(4, revPct)}%` }}
                            className="w-5 rounded-t bg-emerald-600 transition-all"
                          />
                          <div
                            title={`Total Expenses: ${formatRs(pt.totalExpenses)}`}
                            style={{ height: `${Math.max(4, expPct)}%` }}
                            className="w-5 rounded-t bg-rose-600 transition-all"
                          />
                          <div
                            title={`Salaries Paid: ${formatRs(pt.salariesPaid)}`}
                            style={{ height: `${Math.max(4, salPct)}%` }}
                            className="w-5 rounded-t bg-blue-700 transition-all"
                          />
                        </div>
                        <div className="mt-2.5 space-y-1 text-xs">
                          <p className="font-bold text-slate-800 text-center">{pt.label}</p>
                          <p className="text-emerald-700 flex justify-between">
                            <span>Rev:</span>
                            <span className="font-semibold">{formatRs(pt.revenue)}</span>
                          </p>
                          <p className="text-rose-700 flex justify-between">
                            <span>Exp+Sal:</span>
                            <span className="font-semibold">{formatRs(pt.totalExpenses)}</span>
                          </p>
                          <p
                            className={`flex justify-between font-bold ${
                              pt.netProfit >= 0 ? 'text-blue-950' : 'text-red-700'
                            }`}
                          >
                            <span>Net:</span>
                            <span>{formatRs(pt.netProfit)}</span>
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Expense Categories & Recent Fee Receipts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-slate-800">
                  Expense Breakdown by Category
                </h3>
                <div className="divide-y">
                  {(overview?.expenseByCategory || []).map((row) => (
                    <div
                      key={row.category}
                      className="py-2.5 flex items-center justify-between text-xs sm:text-sm"
                    >
                      <span className="text-slate-700 font-medium">{row.category}</span>
                      <span className="font-bold text-slate-900">{formatRs(row.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-slate-800">
                  Recent Fee Receipts
                </h3>
                {(overview?.recentPayments || []).length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-500 py-4">
                    No fee payments recorded yet.
                  </p>
                ) : (
                  <div className="divide-y">
                    {(overview?.recentPayments || []).slice(0, 6).map((p, idx) => (
                      <div
                        key={`${p.challanNumber}-${idx}`}
                        className="py-2 flex items-center justify-between text-xs sm:text-sm gap-2"
                      >
                        <div>
                          <p className="font-semibold text-slate-800">
                            {p.studentName}{' '}
                            <span className="font-mono text-xs text-slate-500">({p.regNumber})</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.challanNumber} • {p.method} • {p.paidOn}
                          </p>
                        </div>
                        <span className="font-bold text-emerald-700">{formatRs(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: STUDENT FEE CHALLANS ================= */}
        {activeTab === 'challans' && (
          <div className="space-y-5">
            {/* Guardian WhatsApp Quick Action Bar after Challan Generation */}
            {latestChallanWhatsApp && (
              <div className="bg-emerald-50/70 rounded-xl border border-emerald-300 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-emerald-950">
                      Guardian WhatsApp Ready — {latestChallanWhatsApp.studentName} (
                      {latestChallanWhatsApp.challanNumber})
                    </h4>
                    <p className="text-xs text-emerald-900">
                      Guardian Number:{' '}
                      <span className="font-mono font-semibold">
                        {latestChallanWhatsApp.normalizedPhone ||
                          latestChallanWhatsApp.rawPhone ||
                          'Not found (opens WhatsApp contact picker)'}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={latestChallanWhatsApp.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Open Guardian WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyWhatsAppMessage(latestChallanWhatsApp.message)}
                      className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-100"
                    >
                      {copiedWhatsApp ? 'Copied!' : 'Copy Message'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLatestChallanWhatsApp(null)}
                      className="text-xs font-bold text-emerald-900 px-2 py-1"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs bg-white/90 border border-emerald-200 rounded-lg p-2.5 text-slate-800">
                  {latestChallanWhatsApp.message}
                </pre>
              </div>
            )}

            {/* Generate Challan Form */}
            <form
              onSubmit={handleCreateChallan}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-800">
                    Generate Student Fee Challan (School, College/FSc, DIT & Pharm-B)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Create fee challans for individual students or bulk-generate for a wing/class/section.
                  </p>
                </div>
                <div className="flex gap-2">
                  {['single', 'bulk'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setChallanMode(m)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                        challanMode === m
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-slate-50 text-slate-700 border-slate-300'
                      }`}
                    >
                      {m === 'single' ? 'Single Student' : 'Bulk Class / Wing'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Billing Plan Presets */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Billing Plan Type
                </label>
                <div className="flex flex-wrap gap-2">
                  {['Monthly', 'Installment', 'Annual', 'Admission'].map((plan) => (
                    <button
                      key={plan}
                      type="button"
                      onClick={() => applyBillingPlanPreset(plan)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                        billingPlan === plan
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {plan === 'Admission' ? 'Newcomer Admission' : plan}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Selection */}
              {challanMode === 'single' ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Student Program Filter
                    </label>
                    <select
                      value={studentProgramFilter}
                      onChange={(e) => setStudentProgramFilter(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    >
                      <option value="ALL">All Programs</option>
                      <option value="school">School</option>
                      <option value="fsc">College / FSc</option>
                      <option value="dit">DIT</option>
                      <option value="bpharm">Pharm-B</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Select Student
                    </label>
                    <select
                      value={studentUserId}
                      onChange={(e) => setStudentUserId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    >
                      {selectableStudents.map((st) => (
                        <option key={st.studentUserId} value={st.studentUserId}>
                          {st.regNumber} — {st.fullName} ({st.programOrClass}
                          {st.section ? ` - ${st.section}` : ''})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Billing Period / Label *
                    </label>
                    <input
                      type="text"
                      required
                      value={billingPeriod}
                      onChange={(e) => setBillingPeriod(e.target.value)}
                      placeholder="e.g. 2026-11 or Installment 1"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Program Bucket
                    </label>
                    <select
                      value={challanProgramBucket}
                      onChange={(e) => setChallanProgramBucket(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    >
                      <option value="school">School</option>
                      <option value="fsc">College / FSc</option>
                      <option value="dit">DIT</option>
                      <option value="bpharm">Pharm-B</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Wing (Optional)
                    </label>
                    <select
                      value={targetWing}
                      onChange={(e) => {
                        setTargetWing(e.target.value);
                        setTargetClass('');
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    >
                      <option value="">All Wings</option>
                      {Object.values(ACADEMIC_WINGS).map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Class / Program (Optional)
                    </label>
                    <select
                      value={targetClass}
                      onChange={(e) => setTargetClass(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    >
                      <option value="">All Classes</option>
                      {allClassOptions.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Section (Optional)
                    </label>
                    <input
                      type="text"
                      value={targetSection}
                      onChange={(e) => setTargetSection(e.target.value)}
                      placeholder="e.g. A, B, Blue"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Billing Period *
                    </label>
                    <input
                      type="text"
                      required
                      value={billingPeriod}
                      onChange={(e) => setBillingPeriod(e.target.value)}
                      placeholder="e.g. 2026-11"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Dates & Installment Tag */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Installment / Plan Note
                  </label>
                  <input
                    type="text"
                    value={installmentLabel}
                    onChange={(e) => setInstallmentLabel(e.target.value)}
                    placeholder="e.g. Installment 1 of 3"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Fee Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Fee Heads / Breakdown</label>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    + Add Fee Head
                  </button>
                </div>
                {lineItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => updateLineItem(idx, 'label', e.target.value)}
                      placeholder="Fee item name (e.g. Monthly Fee, Annual Fee)"
                      className="sm:col-span-5 rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    />
                    <select
                      value={item.category}
                      onChange={(e) => updateLineItem(idx, 'category', e.target.value)}
                      className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    >
                      {FEE_HEAD_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      value={item.amount}
                      onChange={(e) => updateLineItem(idx, 'amount', e.target.value)}
                      placeholder="Amount"
                      className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeLineItem(idx)}
                      disabled={lineItems.length === 1}
                      className="sm:col-span-1 rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-semibold text-red-700 disabled:opacity-40"
                    >
                      X
                    </button>
                  </div>
                ))}
              </div>

              {/* Arrears, Carry Forward & Discount */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Manual Previous Arrears (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={previousArrears}
                    onChange={(e) => setPreviousArrears(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                  {challanMode === 'single' && (
                    <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={autoCarryForwardDues}
                        onChange={(e) => setAutoCarryForwardDues(e.target.checked)}
                      />
                      Auto add existing unpaid challan dues
                    </label>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Scholarship / Discount (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Discount / Remarks
                  </label>
                  <input
                    type="text"
                    value={discountReason || challanRemarks}
                    onChange={(e) => {
                      setDiscountReason(e.target.value);
                      setChallanRemarks(e.target.value);
                    }}
                    placeholder="e.g. Sibling concession / Merit"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Live Total & Submit */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
                <div className="text-xs sm:text-sm text-slate-700">
                  Gross: <span className="font-semibold">{formatRs(draftChallanSummary.gross)}</span> •
                  Discount:{' '}
                  <span className="font-semibold text-amber-700">
                    -{formatRs(draftChallanSummary.discount)}
                  </span>{' '}
                  • Net Payable:{' '}
                  <span className="font-bold text-blue-950 text-base">
                    {formatRs(draftChallanSummary.net)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {challanMode === 'single' && (
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoOpenWhatsApp}
                        onChange={(e) => setAutoOpenWhatsApp(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Auto-open Guardian WhatsApp</span>
                    </label>
                  )}
                  <button
                    type="submit"
                    disabled={submittingChallan}
                    className="rounded-lg bg-blue-950 px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                  >
                    {submittingChallan
                      ? 'Generating...'
                      : challanMode === 'bulk'
                      ? 'Generate Bulk Challans'
                      : 'Generate Challan'}
                  </button>
                </div>
              </div>
            </form>

            {/* Challans Ledger, Program Category Switcher & Filters */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'ALL', label: 'All Challans' },
                    { id: 'school', label: 'School Challans' },
                    { id: 'fsc', label: 'College / FSc Challans' },
                    { id: 'dit', label: 'DIT Challans' },
                    { id: 'bpharm', label: 'Pharm-B Challans' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setChallanCategoryTab(cat.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
                        challanCategoryTab === cat.id
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={challanSearch}
                    onChange={(e) => setChallanSearch(e.target.value)}
                    placeholder="Search student, Reg #, Challan #..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <select
                    value={challanFilterPlan}
                    onChange={(e) => setChallanFilterPlan(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Plans</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Installment">Installment</option>
                    <option value="Annual">Annual</option>
                    <option value="Admission">Admission</option>
                  </select>
                  <select
                    value={challanFilterStatus}
                    onChange={(e) => setChallanFilterStatus(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Unpaid">Unpaid</option>
                    <option value="Partial">Partial</option>
                    <option value="Overdue">Overdue</option>
                    <option value="Paid">Paid</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-xs uppercase text-slate-600">
                      <th className="py-2.5 px-3">Challan #</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Program</th>
                      <th className="py-2.5 px-3">Plan & Period</th>
                      <th className="py-2.5 px-3">Payable</th>
                      <th className="py-2.5 px-3">Paid</th>
                      <th className="py-2.5 px-3">Balance Due</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {loadingChallans ? (
                      <tr>
                        <td colSpan="9" className="py-6 text-center text-slate-500">
                          Loading fee challans...
                        </td>
                      </tr>
                    ) : filteredChallans.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-6 text-center text-slate-500">
                          No fee challans match the selected category or filter.
                        </td>
                      </tr>
                    ) : (
                      filteredChallans.map((ch) => {
                        const bucket =
                          ch.programBucket ||
                          inferProgramBucket({
                            wing: ch.wing,
                            programOrClass: ch.programOrClass,
                          });
                        return (
                          <tr key={ch._id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono text-xs font-semibold">
                              {ch.challanNumber}
                            </td>
                            <td className="py-2.5 px-3">
                              <p className="font-semibold text-slate-800">{ch.studentName}</p>
                              <p className="text-xs text-slate-500">
                                {ch.regNumber} • {ch.programOrClass}
                              </p>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="inline-block rounded-md bg-blue-50 text-blue-950 border border-blue-200 px-2 py-0.5 text-xs font-semibold">
                                {PROGRAM_INFO[bucket]?.badge || 'School'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-semibold text-blue-900">{ch.billingPlan}</span>
                              <p className="text-xs text-slate-500">{ch.billingPeriod}</p>
                            </td>
                            <td className="py-2.5 px-3 font-semibold">{formatRs(ch.netPayable)}</td>
                            <td className="py-2.5 px-3 text-emerald-700 font-semibold">
                              {formatRs(ch.paidAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-rose-700 font-bold">
                              {formatRs(ch.balanceDue)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeStyle(
                                  ch.status
                                )}`}
                              >
                                {ch.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap gap-1.5">
                                {ch.balanceDue > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => openPaymentModal(ch)}
                                    className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                                  >
                                    Collect Fee
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openWhatsAppForChallan(ch)}
                                  className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                                >
                                  WhatsApp
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPrintChallan(ch)}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  Print
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteChallan(ch._id)}
                                  className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                                >
                                  Del
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: CATEGORY EXPENSES (SCHOOL / COLLEGE-FSC / DIT / PHARM-B) ================= */}
        {isExpenseTab && (
          <div className="space-y-5">
            <form
              onSubmit={handleCreateExpense}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
            >
              <h3 className="text-sm sm:text-base font-bold text-slate-800 border-b pb-3">
                Record {currentExpenseLabel} (Categorized)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expense Category *
                  </label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expense Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder={
                      currentExpenseScope === 'bpharm'
                        ? 'e.g. Pharm-B Lab Apparatus / Practicals'
                        : currentExpenseScope === 'dit'
                        ? 'e.g. DIT Computer Lab / Networking Kits'
                        : currentExpenseScope === 'fsc'
                        ? 'e.g. College / FSc Lab Equipment / Practicals'
                        : 'e.g. Electricity Bill / Lab Chemicals'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount (Rs.) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vendor / Payee
                  </label>
                  <input
                    type="text"
                    value={expVendor}
                    onChange={(e) => setExpVendor(e.target.value)}
                    placeholder="e.g. PESCO / Swat Stationers"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={expMethod}
                    onChange={(e) => setExpMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bill / Voucher Ref
                  </label>
                  <input
                    type="text"
                    value={expReceiptRef}
                    onChange={(e) => setExpReceiptRef(e.target.value)}
                    placeholder="Optional receipt/bill #"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={expDescription}
                  onChange={(e) => setExpDescription(e.target.value)}
                  placeholder="Short notes (optional)"
                  className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={savingExpense}
                  className="rounded-lg bg-blue-950 px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                >
                  {savingExpense ? 'Saving...' : `Save ${currentExpenseLabel}`}
                </button>
              </div>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm sm:text-base font-bold text-slate-800">
                  {currentExpenseLabel} Ledger ({visibleScopedExpenses.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={expenseSearch}
                    onChange={(e) => setExpenseSearch(e.target.value)}
                    placeholder="Search title, voucher, vendor..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <select
                    value={expenseFilterCategory}
                    onChange={(e) => setExpenseFilterCategory(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Categories</option>
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Per-Category Download Buttons */}
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2">
                <p className="text-[11px] font-bold uppercase text-slate-600">
                  Download CSV by Expense Category ({currentExpenseLabel})
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const countForCat = scopedExpenses.filter((exp) => exp.category === cat).length;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleDownloadCategoryExpenses(cat)}
                        className="rounded-lg border border-blue-900/30 bg-white px-3 py-1.5 text-xs font-semibold text-blue-950 hover:bg-blue-50 transition"
                      >
                        Download {cat} ({countForCat})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-xs uppercase text-slate-600">
                      <th className="py-2.5 px-3">Voucher #</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Title & Vendor</th>
                      <th className="py-2.5 px-3">Mode</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {loadingExpenses ? (
                      <tr>
                        <td colSpan="7" className="py-6 text-center text-slate-500">
                          Loading expenses...
                        </td>
                      </tr>
                    ) : visibleScopedExpenses.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-6 text-center text-slate-500">
                          No {currentExpenseLabel.toLowerCase()} records found.
                        </td>
                      </tr>
                    ) : (
                      visibleScopedExpenses.map((exp) => (
                        <tr key={exp._id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono text-xs font-semibold">
                            {exp.voucherNumber}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-600">{exp.expenseDate}</td>
                          <td className="py-2.5 px-3 text-xs font-semibold text-blue-900">
                            {exp.category}
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold text-slate-800">{exp.title}</p>
                            {exp.vendorOrPayee && (
                              <p className="text-xs text-slate-500">{exp.vendorOrPayee}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-600">{exp.paymentMethod}</td>
                          <td className="py-2.5 px-3 font-bold text-rose-700">
                            {formatRs(exp.amount)}
                          </td>
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(exp._id)}
                              className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: TEACHER & STAFF SALARIES ================= */}
        {activeTab === 'salaries' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-800">
                  Teacher & Staff Salary Ledger
                </h3>
                <p className="text-xs text-slate-500">
                  Set base salaries, allowances, deductions, and paid amounts per month. Paid salaries automatically update total expenses and net profit.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-slate-600">Pay Month:</label>
                <input
                  type="month"
                  value={payPeriod}
                  onChange={(e) => setPayPeriod(e.target.value || currentMonthStr())}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  value={salarySearch}
                  onChange={(e) => setSalarySearch(e.target.value)}
                  placeholder="Search teacher / staff..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs uppercase text-slate-600">
                    <th className="py-2.5 px-3">Staff / Teacher</th>
                    <th className="py-2.5 px-3">Base (Rs.)</th>
                    <th className="py-2.5 px-3">Allowances</th>
                    <th className="py-2.5 px-3">Deductions</th>
                    <th className="py-2.5 px-3">Net Salary</th>
                    <th className="py-2.5 px-3">Paid (Rs.)</th>
                    <th className="py-2.5 px-3">Method</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {loadingSalaries ? (
                    <tr>
                      <td colSpan="9" className="py-6 text-center text-slate-500">
                        Loading staff & teacher salaries...
                      </td>
                    </tr>
                  ) : filteredSalaries.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-6 text-center text-slate-500">
                        No teachers or staff found.
                      </td>
                    </tr>
                  ) : (
                    filteredSalaries.map((row, index) => {
  const rowKey = String(
    row.staffKey || row.staffProfileId || row.staffUserId || `${row.employeeId}-${index}`
  );
  return (
    <tr key={rowKey} className="hover:bg-slate-50">
      <td className="py-2.5 px-3">
        <p className="font-semibold text-slate-800">
          {row.staffName}
          {row.hasPortalAccount === false && (
            <span className="ml-1 inline-block rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
              Non-Login
            </span>
          )}
        </p>
        <p className="text-xs text-slate-500">
          {row.employeeId} •{' '}
          <span className="capitalize">{row.designation || row.staffRole}</span>
        </p>
      </td>
      <td className="py-2.5 px-3">
        <input
          type="number"
          min="0"
          value={row.baseSalary}
          onChange={(e) =>
            updateSalaryRowField(rowKey, 'baseSalary', e.target.value)
          }
                            className="w-24 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min="0"
                            value={row.allowances}
                            onChange={(e) =>
                              updateSalaryRowField(row.staffUserId, 'allowances', e.target.value)
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min="0"
                            value={row.deductions}
                            onChange={(e) =>
                              updateSalaryRowField(row.staffUserId, 'deductions', e.target.value)
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {formatRs(row.netSalary)}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min="0"
                            value={row.paidAmount}
                            onChange={(e) =>
                              updateSalaryRowField(row.staffUserId, 'paidAmount', e.target.value)
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={row.paymentMethod || 'Cash'}
                            onChange={(e) =>
                              updateSalaryRowField(row.staffUserId, 'paymentMethod', e.target.value)
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            {PAYMENT_METHODS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeStyle(
                              row.status === 'Pending' ? 'Unpaid' : row.status
                            )}`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            disabled={savingSalaryId === String(row.staffUserId)}
                            onClick={() => handleSaveSalaryRow(row)}
                            className="rounded-md bg-blue-900 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                          >
                            {savingSalaryId === String(row.staffUserId) ? '...' : 'Save'}
                          </button>
                        </td>
                      </tr>
                   );
       }))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= COLLECT FEE PAYMENT MODAL ================= */}
        {payingChallan && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleRecordPayment}
              className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl"
            >
              <div className="border-b pb-3">
                <h3 className="text-base font-bold text-slate-900">Record Fee Payment</h3>
                <p className="text-xs text-slate-500">
                  {payingChallan.challanNumber} • {payingChallan.studentName} ({payingChallan.regNumber})
                </p>
                <p className="text-xs font-semibold text-rose-700 mt-1">
                  Balance Due: {formatRs(payingChallan.balanceDue)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount Received (Rs.) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={payingChallan.balanceDue}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Receipt # / Reference
                </label>
                <input
                  type="text"
                  value={payReceiptNo}
                  onChange={(e) => setPayReceiptNo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Bank slip / remarks"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingChallan(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {savingPayment ? 'Saving...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================= PRINT CHALLAN / RECEIPT MODAL ================= */}
        {printChallan && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-xl">
              <div className="text-center border-b pb-3">
                <h3 className="text-base font-bold text-blue-950 uppercase">
                  Crown College of Sciences
                </h3>
                <p className="text-xs text-slate-500">
                  Main GT Road, Rahimabad, Opposite Jalil International Hospital, Mingora, Swat
                </p>
                <p className="text-xs font-semibold text-slate-700 mt-1">
                  Fee Challan / Receipt — {printChallan.challanNumber}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                <p>
                  <span className="font-semibold">Student:</span> {printChallan.studentName}
                </p>
                <p>
                  <span className="font-semibold">Reg #:</span> {printChallan.regNumber}
                </p>
                <p>
                  <span className="font-semibold">Class:</span> {printChallan.programOrClass}
                </p>
                <p>
                  <span className="font-semibold">Plan / Period:</span> {printChallan.billingPlan} (
                  {printChallan.billingPeriod})
                </p>
                <p>
                  <span className="font-semibold">Issue Date:</span> {printChallan.issueDate}
                </p>
                <p>
                  <span className="font-semibold">Due Date:</span> {printChallan.dueDate}
                </p>
              </div>

              <div className="border rounded-lg divide-y text-xs">
                {(printChallan.lineItems || []).map((li, i) => (
                  <div key={i} className="px-3 py-2 flex justify-between">
                    <span>
                      {li.label} <span className="text-slate-400">({li.category})</span>
                    </span>
                    <span className="font-semibold">{formatRs(li.amount)}</span>
                  </div>
                ))}
                {Number(printChallan.previousArrears) > 0 && (
                  <div className="px-3 py-2 flex justify-between text-amber-800">
                    <span>Previous Arrears</span>
                    <span className="font-semibold">{formatRs(printChallan.previousArrears)}</span>
                  </div>
                )}
                {Number(printChallan.discountAmount) > 0 && (
                  <div className="px-3 py-2 flex justify-between text-emerald-700">
                    <span>Discount / Scholarship</span>
                    <span className="font-semibold">-{formatRs(printChallan.discountAmount)}</span>
                  </div>
                )}
                <div className="px-3 py-2 flex justify-between font-bold bg-slate-50">
                  <span>Net Payable</span>
                  <span>{formatRs(printChallan.netPayable)}</span>
                </div>
                <div className="px-3 py-2 flex justify-between text-emerald-700 font-semibold">
                  <span>Amount Paid</span>
                  <span>{formatRs(printChallan.paidAmount)}</span>
                </div>
                <div className="px-3 py-2 flex justify-between text-rose-700 font-bold">
                  <span>Balance Due</span>
                  <span>{formatRs(printChallan.balanceDue)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => setPrintChallan(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg bg-blue-950 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-900"
                >
                  Print Challan
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}