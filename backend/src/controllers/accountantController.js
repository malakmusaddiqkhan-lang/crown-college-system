const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const StaffProfile = require('../models/StaffProfile');
const FeeChallan = require('../models/FeeChallan');
const ExpenseRecord = require('../models/ExpenseRecord');
const { EXPENSE_CATEGORIES } = require('../models/ExpenseRecord');
const SalaryRecord = require('../models/SalaryRecord');

const PROGRAM_BUCKETS = ['school', 'fsc', 'dit', 'bpharm'];
const NON_LOGIN_ROLES = [
  'staff_non_login',
  'non_login',
  'clerk',
  'class_4',
  'class 4',
  'peon',
  'guard',
  'security_guard',
  'other_staff',
];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function currentMonthStr() {
  return todayStr().slice(0, 7);
}

function normalizeDate(val, fallback = todayStr()) {
  if (!val || typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : fallback;
}

function normalizeProgramBucket(val) {
  const clean = String(val || '').trim().toLowerCase();
  if (!clean) return '';
  if (
    clean === 'bpharm' ||
    clean === 'pharm-b' ||
    clean === 'pharm b' ||
    clean === 'b.pharmacy' ||
    clean === 'b pharmacy' ||
    clean === 'pharmacy'
  ) {
    return 'bpharm';
  }
  if (clean === 'dit' || clean.includes('diploma in it') || clean.includes('d.i.t')) {
    return 'dit';
  }
  if (
    clean === 'fsc' ||
    clean === 'college' ||
    clean.includes('fsc') ||
    clean.includes('ics') ||
    clean.includes('fa') ||
    clean.includes('intermediate') ||
    clean.includes('part-i') ||
    clean.includes('part-ii')
  ) {
    return 'fsc';
  }
  if (clean === 'school') {
    return 'school';
  }
  return '';
}

function inferProgramBucket({ wing = '', programOrClass = '', title = '', scope = '' } = {}) {
  const explicit = normalizeProgramBucket(scope);
  if (explicit) return explicit;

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

function formatRoleLabel(role = '') {
  const clean = String(role || '').trim().toLowerCase();
  const labels = {
    teacher: 'Faculty / Teacher',
    accountant: 'Accountant',
    staff_non_login: 'Support Staff',
    non_login: 'Support Staff',
    clerk: 'Clerk',
    class_4: 'Class 4',
    'class 4': 'Class 4',
    peon: 'Peon',
    guard: 'Guard',
    security_guard: 'Security Guard',
    other_staff: 'Support Staff',
  };
  return labels[clean] || clean || 'Staff';
}

function computeChallanTotals(challanDoc) {
  const itemsSum = Array.isArray(challanDoc.lineItems)
    ? challanDoc.lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
    : 0;
  const arrears = Number(challanDoc.previousArrears) || 0;
  const discount = Number(challanDoc.discountAmount) || 0;
  const paid = Array.isArray(challanDoc.payments)
    ? challanDoc.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    : Number(challanDoc.paidAmount) || 0;

  const grossAmount = Math.max(0, itemsSum + arrears);
  const netPayable = Math.max(0, grossAmount - discount);
  const balanceDue = Math.max(0, netPayable - paid);

  let status = 'Unpaid';
  if (netPayable === 0 || balanceDue <= 0) {
    status = 'Paid';
  } else if (paid > 0) {
    status = 'Partial';
  } else if (challanDoc.dueDate && challanDoc.dueDate < todayStr()) {
    status = 'Overdue';
  }

  return { grossAmount, netPayable, paidAmount: paid, balanceDue, status };
}

function computeSalaryTotals(rec) {
  const baseSalary = Math.max(0, Number(rec.baseSalary) || 0);
  const allowances = Math.max(0, Number(rec.allowances) || 0);
  const deductions = Math.max(0, Number(rec.deductions) || 0);
  const paidAmount = Math.max(0, Number(rec.paidAmount) || 0);

  const netSalary = Math.max(0, baseSalary + allowances - deductions);
  const balanceDue = Math.max(0, netSalary - paidAmount);

  let status = 'Pending';
  if (netSalary === 0 || balanceDue <= 0) {
    status = 'Paid';
  } else if (paidAmount > 0) {
    status = 'Partial';
  }

  return { baseSalary, allowances, deductions, netSalary, paidAmount, balanceDue, status };
}

async function generateUniqueChallanNumber() {
  const prefix = `CCS-CH-${todayStr().replace(/-/g, '').slice(2)}`;
  const count = await FeeChallan.countDocuments();
  let seq = count + 1;
  while (true) {
    const candidate = `${prefix}-${String(seq).padStart(4, '0')}`;
    const exists = await FeeChallan.exists({ challanNumber: candidate });
    if (!exists) return candidate;
    seq += 1;
  }
}

async function generateUniqueVoucherNumber() {
  const prefix = `CCS-EXP-${todayStr().replace(/-/g, '').slice(2)}`;
  const count = await ExpenseRecord.countDocuments();
  let seq = count + 1;
  while (true) {
    const candidate = `${prefix}-${String(seq).padStart(4, '0')}`;
    const exists = await ExpenseRecord.exists({ voucherNumber: candidate });
    if (!exists) return candidate;
    seq += 1;
  }
}

// GET /api/accountant/overview?month=YYYY-MM
exports.getOverview = async (req, res) => {
  try {
    const selectedMonth =
      req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month).trim())
        ? String(req.query.month).trim()
        : currentMonthStr();

    const [challans, expenses, salaries] = await Promise.all([
      FeeChallan.find({}).lean(),
      ExpenseRecord.find({}).lean(),
      SalaryRecord.find({}).lean(),
    ]);

    const normalizedChallans = challans.map((c) => {
      const totals = computeChallanTotals(c);
      const programBucket = inferProgramBucket({
        wing: c.wing,
        programOrClass: c.programOrClass,
        scope: c.programBucket,
      });
      return { ...c, ...totals, programBucket };
    });

    const allPayments = [];
    const revenueByProgram = {
      school: 0,
      fsc: 0,
      dit: 0,
      bpharm: 0,
    };

    for (const ch of normalizedChallans) {
      for (const p of ch.payments || []) {
        const payAmt = Number(p.amount) || 0;
        revenueByProgram[ch.programBucket] =
          (revenueByProgram[ch.programBucket] || 0) + payAmt;
        allPayments.push({
          ...p,
          challanNumber: ch.challanNumber,
          studentName: ch.studentName,
          regNumber: ch.regNumber,
          programOrClass: ch.programOrClass,
          programBucket: ch.programBucket,
          billingPlan: ch.billingPlan,
          billingPeriod: ch.billingPeriod,
        });
      }
    }

    const expensesByProgram = {
      school: 0,
      fsc: 0,
      dit: 0,
      bpharm: 0,
    };

    for (const exp of expenses) {
      const bucket = inferProgramBucket({
        scope: exp.scope,
        title: exp.title,
      });
      expensesByProgram[bucket] =
        (expensesByProgram[bucket] || 0) + (Number(exp.amount) || 0);
    }

    const totalBilled = normalizedChallans.reduce((s, c) => s + (c.netPayable || 0), 0);
    const totalCollectedRevenue = allPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const totalStudentDues = normalizedChallans.reduce((s, c) => s + (c.balanceDue || 0), 0);

    const totalOtherExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalSalaryPaid = salaries.reduce((s, sal) => s + (Number(sal.paidAmount) || 0), 0);
    const totalSalaryObligation = salaries.reduce((s, sal) => s + (Number(sal.netSalary) || 0), 0);
    const totalSalaryPending = salaries.reduce((s, sal) => s + (Number(sal.balanceDue) || 0), 0);

    const totalExpensesWithPaidSalaries = totalOtherExpenses + totalSalaryPaid;
    const netProfit = totalCollectedRevenue - totalExpensesWithPaidSalaries;

    const monthPayments = allPayments.filter((p) => String(p.paidOn || '').startsWith(selectedMonth));
    const monthCollected = monthPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const monthExpenses = expenses
      .filter((e) => String(e.expenseDate || '').startsWith(selectedMonth))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const monthSalariesPaid = salaries
      .filter((sal) => sal.payPeriod === selectedMonth)
      .reduce((s, sal) => s + (Number(sal.paidAmount) || 0), 0);
    const monthSalariesNet = salaries
      .filter((sal) => sal.payPeriod === selectedMonth)
      .reduce((s, sal) => s + (Number(sal.netSalary) || 0), 0);
    const monthTotalExpensesWithSalaries = monthExpenses + monthSalariesPaid;
    const monthNetProfit = monthCollected - monthTotalExpensesWithSalaries;

    const today = todayStr();
    const todayPayments = allPayments.filter((p) => p.paidOn === today);
    const todayCollection = todayPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const todayCash = todayPayments
      .filter((p) => p.method === 'Cash')
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const todayNonCash = todayCollection - todayCash;

    const categoryMap = new Map();
    for (const cat of EXPENSE_CATEGORIES) {
      categoryMap.set(cat, 0);
    }
    for (const exp of expenses) {
      const cat = exp.category || 'Marketing, Events & Miscellaneous';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + (Number(exp.amount) || 0));
    }
    const expenseByCategory = Array.from(categoryMap.entries()).map(([category, amount]) => ({
      category,
      amount,
    }));

    const [selYear, selMon] = selectedMonth.split('-').map(Number);
    const monthlySeries = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const dt = new Date(selYear, selMon - 1 - offset, 1);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleString('en-US', { month: 'short', year: '2-digit' });

      const rev = allPayments
        .filter((p) => String(p.paidOn || '').startsWith(ym))
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

      const nonSalaryExp = expenses
        .filter((e) => String(e.expenseDate || '').startsWith(ym))
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

      const salPaid = salaries
        .filter((s) => s.payPeriod === ym)
        .reduce((sum, s) => sum + (Number(s.paidAmount) || 0), 0);

      const totalExp = nonSalaryExp + salPaid;
      monthlySeries.push({
        month: ym,
        label,
        grossRevenue: rev,
        revenue: rev,
        otherExpenses: nonSalaryExp,
        salariesPaid: salPaid,
        totalExpenses: totalExp,
        netRevenueAfterExpenses: rev - totalExp,
        netProfit: rev - totalExp,
      });
    }

    const statusCounts = { Unpaid: 0, Partial: 0, Paid: 0, Overdue: 0 };
    const planTotals = { Monthly: 0, Installment: 0, Annual: 0, Admission: 0 };
    for (const ch of normalizedChallans) {
      statusCounts[ch.status] = (statusCounts[ch.status] || 0) + 1;
      if (planTotals[ch.billingPlan] !== undefined) {
        planTotals[ch.billingPlan] += ch.netPayable || 0;
      }
    }

    return res.status(200).json({
      selectedMonth,
      kpis: {
        totalBilled,
        grossCollectedRevenue: totalCollectedRevenue,
        totalCollectedRevenue,
        totalStudentDues,
        totalOtherExpenses,
        totalSalaryPaid,
        totalSalaryObligation,
        totalSalaryPending,
        totalExpensesWithPaidSalaries,
        netRevenueAfterExpenses: netProfit,
        netProfit,
        monthGrossRevenue: monthCollected,
        monthCollected,
        monthExpenses,
        monthSalariesPaid,
        monthSalariesNet,
        monthTotalExpensesWithSalaries,
        monthNetRevenueAfterExpenses: monthNetProfit,
        monthNetProfit,
        todayCollection,
        todayCash,
        todayNonCash,
      },
      revenueByProgram,
      expensesByProgram,
      statusCounts,
      planTotals,
      expenseByCategory,
      monthlySeries,
      recentPayments: allPayments
        .sort((a, b) => String(b.paidOn || '').localeCompare(String(a.paidOn || '')))
        .slice(0, 12),
      categories: EXPENSE_CATEGORIES,
    });
  } catch (err) {
    console.error('Accountant overview error:', err);
    return res.status(500).json({ message: 'Failed to compute financial overview.' });
  }
};

// GET /api/accountant/students
exports.listStudentsForBilling = async (req, res) => {
  try {
    const { search, wing, programOrClass } = req.query;
    const profiles = await StudentProfile.find({})
      .populate('user', 'fullName username isActive')
      .sort({ createdAt: -1 })
      .lean();

    let list = profiles
      .filter((p) => p.user)
      .map((p) => ({
        studentProfileId: p._id,
        studentUserId: p.user._id,
        fullName: p.studentName || p.user.fullName,
        fatherName: p.fatherName || '',
        regNumber: p.officeUse?.regNumber || '',
        wing: p.wing || '',
        programOrClass: p.programOrClass || '',
        programBucket: inferProgramBucket({
          wing: p.wing,
          programOrClass: p.programOrClass,
        }),
        section: p.section || '',
        sessionBatch: p.sessionBatch || '',
        guardianName: p.guardian?.fullName || p.guardianName || p.fatherName || '',
        guardianPhone:
          p.guardian?.contactNumber || p.guardianPhone || p.contactNumber || '',
        contactNumber: p.contactNumber || p.guardian?.contactNumber || '',
      }));

    if (wing && String(wing).trim()) {
      const w = String(wing).trim().toLowerCase();
      list = list.filter((s) => s.wing.toLowerCase() === w);
    }
    if (programOrClass && String(programOrClass).trim()) {
      const c = String(programOrClass).trim().toLowerCase();
      list = list.filter((s) => s.programOrClass.toLowerCase().includes(c));
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.regNumber.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          s.programOrClass.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ students: list });
  } catch (err) {
    console.error('List students for billing error:', err);
    return res.status(500).json({ message: 'Failed to load students.' });
  }
};

// GET /api/accountant/challans
exports.listChallans = async (req, res) => {
  try {
    const { status, billingPlan, programOrClass, programBucket, search } = req.query;
    const docs = await FeeChallan.find({}).sort({ createdAt: -1 }).lean();

    let challans = docs.map((d) => ({
      ...d,
      ...computeChallanTotals(d),
      programBucket: inferProgramBucket({
        wing: d.wing,
        programOrClass: d.programOrClass,
        scope: d.programBucket,
      }),
    }));

    if (programBucket && PROGRAM_BUCKETS.includes(String(programBucket).trim().toLowerCase())) {
      const targetBucket = String(programBucket).trim().toLowerCase();
      challans = challans.filter((c) => c.programBucket === targetBucket);
    }
    if (status && status !== 'ALL') {
      challans = challans.filter((c) => c.status === status);
    }
    if (billingPlan && billingPlan !== 'ALL') {
      challans = challans.filter((c) => c.billingPlan === billingPlan);
    }
    if (programOrClass && String(programOrClass).trim()) {
      const cFilter = String(programOrClass).trim().toLowerCase();
      challans = challans.filter((c) => String(c.programOrClass || '').toLowerCase().includes(cFilter));
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      challans = challans.filter(
        (c) =>
          String(c.challanNumber || '').toLowerCase().includes(q) ||
          String(c.studentName || '').toLowerCase().includes(q) ||
          String(c.regNumber || '').toLowerCase().includes(q) ||
          String(c.billingPeriod || '').toLowerCase().includes(q) ||
          String(c.programOrClass || '').toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ challans });
  } catch (err) {
    console.error('List challans error:', err);
    return res.status(500).json({ message: 'Failed to fetch fee challans.' });
  }
};

// POST /api/accountant/challans (supports single student or bulk class/wing)
exports.createChallans = async (req, res) => {
  try {
    const {
      mode = 'single',
      studentUserId,
      wing,
      programOrClass,
      programBucket: requestedBucket,
      section,
      billingPlan = 'Monthly',
      billingPeriod,
      installmentLabel = '',
      issueDate,
      dueDate,
      lineItems = [],
      previousArrears = 0,
      discountAmount = 0,
      discountReason = '',
      autoCarryForwardDues = false,
      remarks = '',
    } = req.body;

    if (!billingPeriod || !String(billingPeriod).trim()) {
      return res.status(400).json({ message: 'Billing period (e.g., 2026-11 or Installment 1) is required.' });
    }

    const validItems = Array.isArray(lineItems)
      ? lineItems
          .filter((li) => li && String(li.label || '').trim() && Number(li.amount) > 0)
          .map((li) => ({
            label: String(li.label).trim(),
            category: li.category || 'Tuition',
            amount: Number(li.amount),
          }))
      : [];

    if (validItems.length === 0 && (!autoCarryForwardDues && (Number(previousArrears) || 0) <= 0)) {
      return res.status(400).json({ message: 'Add at least one fee item with an amount greater than 0.' });
    }

    let targetProfiles = [];
    if (mode === 'bulk') {
      const allProfiles = await StudentProfile.find({}).populate('user', 'fullName username isActive').lean();
      targetProfiles = allProfiles.filter((p) => {
        if (!p.user) return false;
        if (wing && String(wing).trim() && String(p.wing || '').toLowerCase() !== String(wing).trim().toLowerCase()) {
          return false;
        }
        if (
          programOrClass &&
          String(programOrClass).trim() &&
          String(p.programOrClass || '').toLowerCase() !== String(programOrClass).trim().toLowerCase()
        ) {
          return false;
        }
        if (
          section &&
          String(section).trim() &&
          String(p.section || '').toLowerCase() !== String(section).trim().toLowerCase()
        ) {
          return false;
        }
        return true;
      });
      if (targetProfiles.length === 0) {
        return res.status(404).json({ message: 'No matching students found for bulk challan generation.' });
      }
    } else {
      if (!studentUserId) {
        return res.status(400).json({ message: 'Please select a student.' });
      }
      const sp = await StudentProfile.findOne({ user: studentUserId })
        .populate('user', 'fullName username isActive')
        .lean();
      if (!sp || !sp.user) {
        return res.status(404).json({ message: 'Student profile not found.' });
      }
      targetProfiles = [sp];
    }

    const cleanIssueDate = normalizeDate(issueDate, todayStr());
    const cleanDueDate = normalizeDate(dueDate, cleanIssueDate);
    const createdChallans = [];

    for (const sp of targetProfiles) {
      let arrears = Math.max(0, Number(previousArrears) || 0);
      if (autoCarryForwardDues) {
        const existing = await FeeChallan.find({ studentUser: sp.user._id }).lean();
        const openDues = existing.reduce((sum, c) => sum + (computeChallanTotals(c).balanceDue || 0), 0);
        arrears += openDues;
      }

      const discount = Math.max(0, Number(discountAmount) || 0);
      const challanNumber = await generateUniqueChallanNumber();
      const resolvedProgram = programOrClass || sp.programOrClass || '';
      const resolvedBucket = inferProgramBucket({
        wing: wing || sp.wing,
        programOrClass: resolvedProgram,
        scope: requestedBucket,
      });

      const draft = {
        lineItems: validItems,
        previousArrears: arrears,
        discountAmount: discount,
        dueDate: cleanDueDate,
        payments: [],
      };

      const totals = computeChallanTotals(draft);

      const doc = await FeeChallan.create({
        challanNumber,
        studentProfile: sp._id,
        studentUser: sp.user._id,
        regNumber: sp.officeUse?.regNumber || 'N/A',
        studentName: sp.studentName || sp.user.fullName,
        fatherName: sp.fatherName || '',
        wing: wing || sp.wing || '',
        programOrClass: resolvedProgram,
        programBucket: resolvedBucket,
        section: section || sp.section || '',
        sessionBatch: sp.sessionBatch || '',
        billingPlan,
        billingPeriod: String(billingPeriod).trim(),
        installmentLabel: String(installmentLabel || '').trim(),
        issueDate: cleanIssueDate,
        dueDate: cleanDueDate,
        lineItems: validItems,
        previousArrears: arrears,
        discountAmount: discount,
        discountReason: String(discountReason || '').trim(),
        ...totals,
        remarks: String(remarks || '').trim(),
        payments: [],
        createdBy: req.user._id,
        createdByName: req.user.fullName,
      });

      createdChallans.push({
        ...doc.toObject(),
        programBucket: resolvedBucket,
      });
    }

    return res.status(201).json({
      message:
        createdChallans.length === 1
          ? `Fee challan ${createdChallans[0].challanNumber} created.`
          : `Generated ${createdChallans.length} fee challans successfully.`,
      count: createdChallans.length,
      challans: createdChallans,
    });
  } catch (err) {
    console.error('Create challans error:', err);
    return res.status(500).json({ message: 'Failed to create fee challan(s).' });
  }
};

// POST /api/accountant/challans/:id/pay
exports.recordChallanPayment = async (req, res) => {
  try {
    const { amount, method = 'Cash', receiptNumber = '', referenceNote = '', paidOn } = req.body;
    const payAmt = Number(amount);
    if (!payAmt || payAmt <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0.' });
    }

    const challan = await FeeChallan.findById(req.params.id);
    if (!challan) {
      return res.status(404).json({ message: 'Fee challan not found.' });
    }

    const currentTotals = computeChallanTotals(challan);
    if (payAmt > currentTotals.balanceDue + 0.01) {
      return res.status(400).json({
        message: `Payment (Rs. ${payAmt}) exceeds remaining balance (Rs. ${currentTotals.balanceDue}).`,
      });
    }

    challan.payments.push({
      amount: payAmt,
      method,
      receiptNumber:
        String(receiptNumber || '').trim() || `RCPT-${Date.now().toString().slice(-6)}`,
      referenceNote: String(referenceNote || '').trim(),
      paidOn: normalizeDate(paidOn, todayStr()),
      recordedBy: req.user._id,
      recordedByName: req.user.fullName,
    });

    const updatedTotals = computeChallanTotals(challan);
    challan.grossAmount = updatedTotals.grossAmount;
    challan.netPayable = updatedTotals.netPayable;
    challan.paidAmount = updatedTotals.paidAmount;
    challan.balanceDue = updatedTotals.balanceDue;
    challan.status = updatedTotals.status;

    await challan.save();

    return res.status(200).json({
      message: `Recorded payment of Rs. ${payAmt.toLocaleString()} for ${challan.studentName}.`,
      challan,
    });
  } catch (err) {
    console.error('Record challan payment error:', err);
    return res.status(500).json({ message: 'Failed to record fee payment.' });
  }
};

// DELETE /api/accountant/challans/:id
exports.deleteChallan = async (req, res) => {
  try {
    const deleted = await FeeChallan.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Fee challan not found.' });
    }
    return res.status(200).json({ message: `Challan ${deleted.challanNumber} deleted.` });
  } catch (err) {
    console.error('Delete challan error:', err);
    return res.status(500).json({ message: 'Failed to delete challan.' });
  }
};

// GET /api/accountant/expenses
exports.listExpenses = async (req, res) => {
  try {
    const { category, month, search, scope } = req.query;
    const docs = await ExpenseRecord.find({}).sort({ expenseDate: -1, createdAt: -1 }).lean();

    let expenses = docs.map((d) => ({
      ...d,
      scope: inferProgramBucket({ scope: d.scope, title: d.title }),
    }));

    if (scope && PROGRAM_BUCKETS.includes(String(scope).trim().toLowerCase())) {
      const targetScope = String(scope).trim().toLowerCase();
      expenses = expenses.filter((e) => e.scope === targetScope);
    }
    if (category && category !== 'ALL') {
      expenses = expenses.filter((e) => e.category === category);
    }
    if (month && /^\d{4}-\d{2}$/.test(String(month).trim())) {
      expenses = expenses.filter((e) => String(e.expenseDate || '').startsWith(String(month).trim()));
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      expenses = expenses.filter(
        (e) =>
          String(e.voucherNumber || '').toLowerCase().includes(q) ||
          String(e.title || '').toLowerCase().includes(q) ||
          String(e.vendorOrPayee || '').toLowerCase().includes(q) ||
          String(e.category || '').toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ expenses, categories: EXPENSE_CATEGORIES });
  } catch (err) {
    console.error('List expenses error:', err);
    return res.status(500).json({ message: 'Failed to load expenses.' });
  }
};

// POST /api/accountant/expenses
exports.createExpense = async (req, res) => {
  try {
    const {
      scope = 'school',
      category,
      title,
      description = '',
      vendorOrPayee = '',
      amount,
      expenseDate,
      paymentMethod = 'Cash',
      receiptRef = '',
    } = req.body;

    if (!EXPENSE_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Please select a valid expense category.' });
    }
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Expense title is required.' });
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      return res.status(400).json({ message: 'Expense amount must be greater than 0.' });
    }

    const cleanScope = inferProgramBucket({ scope, title });
    const scopeNames = {
      school: 'School',
      fsc: 'College / FSc',
      dit: 'DIT',
      bpharm: 'Pharm-B',
    };

    const voucherNumber = await generateUniqueVoucherNumber();
    const record = await ExpenseRecord.create({
      voucherNumber,
      scope: cleanScope,
      category,
      title: String(title).trim(),
      description: String(description || '').trim(),
      vendorOrPayee: String(vendorOrPayee || '').trim(),
      amount: amt,
      expenseDate: normalizeDate(expenseDate, todayStr()),
      paymentMethod,
      receiptRef: String(receiptRef || '').trim(),
      recordedBy: req.user._id,
      recordedByName: req.user.fullName,
    });

    return res.status(201).json({
      message: `${scopeNames[cleanScope] || 'School'} expense voucher ${record.voucherNumber} recorded.`,
      expense: {
        ...record.toObject(),
        scope: cleanScope,
      },
    });
  } catch (err) {
    console.error('Create expense error:', err);
    return res.status(500).json({ message: 'Failed to record expense.' });
  }
};

// DELETE /api/accountant/expenses/:id
exports.deleteExpense = async (req, res) => {
  try {
    const deleted = await ExpenseRecord.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Expense record not found.' });
    }
    return res.status(200).json({ message: `Expense ${deleted.voucherNumber} removed.` });
  } catch (err) {
    console.error('Delete expense error:', err);
    return res.status(500).json({ message: 'Failed to remove expense.' });
  }
};

// GET /api/accountant/salaries?payPeriod=YYYY-MM
// GET /api/accountant/salaries?payPeriod=YYYY-MM
exports.getSalariesRoster = async (req, res) => {
  try {
    const payPeriod =
      req.query.payPeriod && /^\d{4}-\d{2}$/.test(String(req.query.payPeriod).trim())
        ? String(req.query.payPeriod).trim()
        : currentMonthStr();

    const [staffUsers, staffProfiles, periodRecords, allPreviousRecords] = await Promise.all([
      User.find({ role: { $in: ['teacher', 'accountant'] } })
        .select('fullName username role isActive')
        .lean(),
      StaffProfile.find({}).lean(),
      SalaryRecord.find({ payPeriod }).lean(),
      SalaryRecord.find({}).sort({ updatedAt: -1 }).lean(),
    ]);

    const userById = new Map(staffUsers.map((u) => [String(u._id), u]));
    const profileByUserId = new Map(
      staffProfiles.filter((sp) => sp.user).map((sp) => [String(sp.user), sp])
    );

    const periodRecByProfileId = new Map();
    const periodRecByUserId = new Map();
    for (const r of periodRecords) {
      if (r.staffProfile) periodRecByProfileId.set(String(r.staffProfile), r);
      if (r.staffUser) periodRecByUserId.set(String(r.staffUser), r);
    }

    const latestByProfileId = new Map();
    const latestByUserId = new Map();
    for (const r of allPreviousRecords) {
      if (r.staffProfile && !latestByProfileId.has(String(r.staffProfile))) {
        latestByProfileId.set(String(r.staffProfile), r);
      }
      if (r.staffUser && !latestByUserId.has(String(r.staffUser))) {
        latestByUserId.set(String(r.staffUser), r);
      }
    }

    const entries = [];
    const seenUserIds = new Set();

    for (const sp of staffProfiles) {
      const roleKey = String(sp.staffRole || '').trim().toLowerCase();
      const linkedUser = sp.user ? userById.get(String(sp.user)) : null;

      if (!linkedUser && !NON_LOGIN_ROLES.includes(roleKey) && sp.hasPortalAccount !== false) {
        continue;
      }

      const uid = linkedUser ? String(linkedUser._id) : null;
      if (uid) seenUserIds.add(uid);

      const profileIdStr = String(sp._id);
      const existing =
        periodRecByProfileId.get(profileIdStr) ||
        (uid ? periodRecByUserId.get(uid) : null) ||
        null;
      const fallback =
        latestByProfileId.get(profileIdStr) ||
        (uid ? latestByUserId.get(uid) : null) ||
        null;

      const baseSalary = existing
        ? Number(existing.baseSalary) || 0
        : fallback
        ? Number(fallback.baseSalary) || 0
        : 0;
      const allowances = existing
        ? Number(existing.allowances) || 0
        : fallback
        ? Number(fallback.allowances) || 0
        : 0;
      const deductions = existing ? Number(existing.deductions) || 0 : 0;
      const paidAmount = existing ? Number(existing.paidAmount) || 0 : 0;

      const totals = computeSalaryTotals({
        baseSalary,
        allowances,
        deductions,
        paidAmount,
      });

      const resolvedRole = roleKey || linkedUser?.role || 'other_staff';
      const hasPortalAccount =
        typeof sp.hasPortalAccount === 'boolean' ? sp.hasPortalAccount : Boolean(linkedUser);

      entries.push({
        _id: existing?._id || null,
        staffKey: `profile:${profileIdStr}`,
        staffUserId: linkedUser?._id || null,
        staffProfileId: sp._id,
        hasPortalAccount,
        employeeId: sp.employeeId || linkedUser?.username || profileIdStr.slice(-5).toUpperCase(),
        staffName: sp.fullName || linkedUser?.fullName || 'Staff Member',
        username: linkedUser?.username || '',
        staffRole: resolvedRole,
        designation: sp.designation || formatRoleLabel(resolvedRole),
        assignedClasses: Array.isArray(sp.assignedClasses) ? sp.assignedClasses : [],
        assignedSubjects: Array.isArray(sp.assignedSubjects) ? sp.assignedSubjects : [],
        payPeriod,
        baseSalary,
        allowances,
        deductions,
        netSalary: totals.netSalary,
        paidAmount: totals.paidAmount,
        balanceDue: totals.balanceDue,
        status: totals.status,
        paymentDate: existing?.paymentDate || '',
        paymentMethod: existing?.paymentMethod || fallback?.paymentMethod || 'Cash',
        remarks: existing?.remarks || '',
      });
    }

    // Also include login staff users who don't yet have a StaffProfile document
    for (const u of staffUsers) {
      const uid = String(u._id);
      if (seenUserIds.has(uid) || profileByUserId.has(uid)) continue;

      const existing = periodRecByUserId.get(uid) || null;
      const fallback = latestByUserId.get(uid) || null;

      const baseSalary = existing
        ? Number(existing.baseSalary) || 0
        : fallback
        ? Number(fallback.baseSalary) || 0
        : 0;
      const allowances = existing
        ? Number(existing.allowances) || 0
        : fallback
        ? Number(fallback.allowances) || 0
        : 0;
      const deductions = existing ? Number(existing.deductions) || 0 : 0;
      const paidAmount = existing ? Number(existing.paidAmount) || 0 : 0;

      const totals = computeSalaryTotals({
        baseSalary,
        allowances,
        deductions,
        paidAmount,
      });

      entries.push({
        _id: existing?._id || null,
        staffKey: `user:${uid}`,
        staffUserId: u._id,
        staffProfileId: null,
        hasPortalAccount: true,
        employeeId: u.username,
        staffName: u.fullName,
        username: u.username,
        staffRole: u.role,
        designation: formatRoleLabel(u.role),
        assignedClasses: [],
        assignedSubjects: [],
        payPeriod,
        baseSalary,
        allowances,
        deductions,
        netSalary: totals.netSalary,
        paidAmount: totals.paidAmount,
        balanceDue: totals.balanceDue,
        status: totals.status,
        paymentDate: existing?.paymentDate || '',
        paymentMethod: existing?.paymentMethod || fallback?.paymentMethod || 'Cash',
        remarks: existing?.remarks || '',
      });
    }

    entries.sort((a, b) => a.staffName.localeCompare(b.staffName));

    return res.status(200).json({ payPeriod, roster: entries });
  } catch (err) {
    console.error('Get salaries roster error:', err);
    return res.status(500).json({ message: 'Failed to load staff & teacher salaries.' });
  }
};


const ALLOWED_PAYMENT_METHODS = new Set([
  'Cash',
  'Bank Transfer',
  'JazzCash/Easypaisa',
  'Cheque',
]);

// PUT /api/accountant/salaries
exports.upsertSalaryRecord = async (req, res) => {
  try {
    const {
      staffUserId,
      staffProfileId,
      payPeriod = currentMonthStr(),
      baseSalary = 0,
      allowances = 0,
      deductions = 0,
      paidAmount = 0,
      paymentDate = '',
      paymentMethod = 'Cash',
      remarks = '',
    } = req.body;

    if (!staffUserId && !staffProfileId) {
      return res
        .status(400)
        .json({ message: 'staffUserId or staffProfileId is required.' });
    }

    let user = null;
    let sp = null;

    if (staffProfileId) {
      sp = await StaffProfile.findById(staffProfileId).lean();
      if (!sp) {
        return res.status(404).json({ message: 'Staff profile not found.' });
      }
      if (sp.user) {
        user = await User.findById(sp.user).select('fullName username role').lean();
      }
    } else if (staffUserId) {
      user = await User.findById(staffUserId).select('fullName username role').lean();
      sp = await StaffProfile.findOne({ user: staffUserId }).lean();
      if (!sp && !user) {
        sp = await StaffProfile.findById(staffUserId).lean();
      }
      if (!user && !sp) {
        return res.status(404).json({ message: 'Staff/teacher record not found.' });
      }
    }

    const totals = computeSalaryTotals({
      baseSalary,
      allowances,
      deductions,
      paidAmount,
    });

    const cleanPeriod = /^\d{4}-\d{2}$/.test(String(payPeriod).trim())
      ? String(payPeriod).trim()
      : currentMonthStr();

    const effectivePayDate =
      totals.paidAmount > 0
        ? normalizeDate(paymentDate, todayStr())
        : paymentDate
        ? String(paymentDate).trim()
        : '';

    const resolvedUserId = user?._id || sp?.user || null;
    const resolvedProfileId = sp?._id || null;
    const resolvedRole = sp?.staffRole || user?.role || 'other_staff';
    const resolvedName = sp?.fullName || user?.fullName || 'Staff Member';
    const resolvedEmployeeId =
      sp?.employeeId ||
      user?.username ||
      (resolvedProfileId ? String(resolvedProfileId).slice(-5).toUpperCase() : 'EMP');

    const safePaymentMethod = ALLOWED_PAYMENT_METHODS.has(paymentMethod)
      ? paymentMethod
      : 'Cash';

    const lookupConditions = [];
    if (resolvedProfileId) {
      lookupConditions.push({ staffProfile: resolvedProfileId });
    }
    if (resolvedUserId) {
      lookupConditions.push({ staffUser: resolvedUserId });
    }

    const existingRecord = lookupConditions.length
      ? await SalaryRecord.findOne({
          payPeriod: cleanPeriod,
          $or: lookupConditions,
        }).lean()
      : null;

    const matchFilter = existingRecord
      ? { _id: existingRecord._id }
      : resolvedProfileId
      ? { staffProfile: resolvedProfileId, payPeriod: cleanPeriod }
      : { staffUser: resolvedUserId, payPeriod: cleanPeriod };

    const record = await SalaryRecord.findOneAndUpdate(
      matchFilter,
      {
        $set: {
          staffUser: resolvedUserId,
          staffProfile: resolvedProfileId,
          employeeId: resolvedEmployeeId,
          staffName: resolvedName,
          staffRole: resolvedRole,
          designation: sp?.designation || formatRoleLabel(resolvedRole),
          payPeriod: cleanPeriod,
          baseSalary: totals.baseSalary,
          allowances: totals.allowances,
          deductions: totals.deductions,
          netSalary: totals.netSalary,
          paidAmount: totals.paidAmount,
          balanceDue: totals.balanceDue,
          status: totals.status,
          paymentDate: effectivePayDate,
          paymentMethod: safePaymentMethod,
          remarks: String(remarks || '').trim(),
          updatedBy: req.user?._id || null,
          updatedByName: req.user?.fullName || '',
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      message: `Salary record saved for ${resolvedName} (${cleanPeriod}).`,
      salary: record,
    });
  } catch (err) {
    console.error('Upsert salary record error:', err);
    if (err?.code === 11000) {
      return res
        .status(409)
        .json({ message: 'Duplicate salary record conflict for this staff member and period.' });
    }
    if (err?.name === 'ValidationError' || err?.name === 'CastError') {
      return res.status(400).json({ message: err.message || 'Invalid salary data.' });
    }
    return res.status(500).json({ message: 'Failed to save salary record.' });
  }
};
