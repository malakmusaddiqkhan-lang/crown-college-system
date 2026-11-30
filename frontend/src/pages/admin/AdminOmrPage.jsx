import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileCheck2, Printer, PlusCircle, CheckSquare, Trash2, Upload } from 'lucide-react';
import PortalLayout from '../../components/layout/PortalLayout';
import axiosClient from '../../api/axiosClient';
import { COLLEGE_INFO } from '../../constants/collegeInfo';
import { ACADEMIC_WINGS, PROGRAMS_BY_WING } from '../../constants/academics';
import { ADMIN_NAV } from './AdminDashboard';

const OPTIONS = ['A', 'B', 'C', 'D'];

function makeBlankKeyItem(qNum) {
  return {
    questionNumber: qNum,
    questionText: '',
    optionA: 'Option A',
    optionB: 'Option B',
    optionC: 'Option C',
    optionD: 'Option D',
    correctOption: 'A',
  };
}

const AdminOmrPage = () => {
  const [papers, setPapers] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedPaperId, setSelectedPaperId] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  // Create OMR paper state
  const [title, setTitle] = useState('BISE Swat Pattern Objective Paper');
  const [subject, setSubject] = useState('Physics');
  const [wing, setWing] = useState(Object.values(ACADEMIC_WINGS)[1] || '');
  const [programOrClass, setProgramOrClass] = useState('');
  const [sessionYear, setSessionYear] = useState('2026-2027');
  const [totalQuestions, setTotalQuestions] = useState(20);
  const [marksPerQuestion, setMarksPerQuestion] = useState(1);
  const [wrongDeduction, setWrongDeduction] = useState(0);
  const [creating, setCreating] = useState(false);

  // Question Paper & Answer Key editor state
  const [keyDraft, setKeyDraft] = useState([]);
  const [savingKey, setSavingKey] = useState(false);
  const [printMode, setPrintMode] = useState('question_paper'); // 'question_paper' | 'bubbles_only'

  // Student OMR checking + paper upload state
  const [studentUserId, setStudentUserId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [gradingMode, setGradingMode] = useState('direct_subject_objective');
  const [uploadedPaperUrl, setUploadedPaperUrl] = useState('');
  const [uploadedPaperName, setUploadedPaperName] = useState('');
  const [studentAnswers, setStudentAnswers] = useState([]);
  const [checking, setChecking] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const loadOmrData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/omr/papers');
      const list = res.data?.papers || [];
      const stList = res.data?.students || [];
      setPapers(list);
      setStudents(stList);
      if (stList.length > 0) {
        setStudentUserId((prev) => prev || String(stList[0].studentUserId));
      }
      if (list.length > 0) {
        setSelectedPaperId((prev) => prev || String(list[0]._id));
      }
    } catch (err) {
      console.error('Load OMR error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOmrData();
  }, [loadOmrData]);

  const activePaper = useMemo(
    () => papers.find((p) => String(p._id) === String(selectedPaperId)) || null,
    [papers, selectedPaperId]
  );

  useEffect(() => {
    if (!activePaper) {
      setKeyDraft([]);
      setStudentAnswers([]);
      return;
    }
    const qCount = activePaper.totalQuestions || 20;
    const kMap = new Map(
      (activePaper.answerKey || []).map((k) => [Number(k.questionNumber), k])
    );
    const nextKey = [];
    const nextAns = [];
    for (let i = 1; i <= qCount; i += 1) {
      const found = kMap.get(i);
      nextKey.push({
        ...makeBlankKeyItem(i),
        ...(found || {}),
        questionNumber: i,
        correctOption: ['A', 'B', 'C', 'D'].includes(String(found?.correctOption || '').toUpperCase())
          ? String(found.correctOption).toUpperCase()
          : 'A',
      });
      nextAns.push({ questionNumber: i, selectedOption: '' });
    }
    setKeyDraft(nextKey);
    setStudentAnswers(nextAns);
    setLastResult(null);
    setUploadedPaperUrl('');
    setUploadedPaperName('');
  }, [activePaper]);

  const programOptions = useMemo(() => {
    if (!wing || !PROGRAMS_BY_WING?.[wing]) return [];
    return PROGRAMS_BY_WING[wing];
  }, [wing]);

  function handleKeyFieldChange(idx, field, value) {
    setKeyDraft((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function handlePaperFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedPaperName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPaperUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleCreatePaper(e) {
    e.preventDefault();
    setCreating(true);
    setBanner(null);
    try {
      const chosenClass = programOrClass || programOptions[0] || 'General Class';
      const res = await axiosClient.post('/omr/papers', {
        title,
        subject,
        wing,
        programOrClass: chosenClass,
        sessionYear,
        totalQuestions,
        marksPerQuestion,
        wrongDeduction,
      });
      setBanner({ type: 'success', text: res.data?.message || 'OMR Paper created.' });
      const createdId = res.data?.paper?._id;
      await loadOmrData();
      if (createdId) setSelectedPaperId(String(createdId));
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create OMR paper.',
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveKey() {
    if (!activePaper) return;
    setSavingKey(true);
    setBanner(null);
    try {
      const res = await axiosClient.put(`/omr/papers/${activePaper._id}/answer-key`, {
        answerKey: keyDraft,
      });
      setBanner({ type: 'success', text: res.data?.message || 'Questions & answer key saved.' });
      await loadOmrData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save questions & answer key.',
      });
    } finally {
      setSavingKey(false);
    }
  }

  async function handleCheckSheet(e) {
    e.preventDefault();
    if (!activePaper) return;
    setChecking(true);
    setBanner(null);
    try {
      const res = await axiosClient.post(`/omr/papers/${activePaper._id}/check`, {
        studentUserId,
        rollNumber,
        answers: studentAnswers,
        uploadedPaperUrl,
        uploadedPaperName,
        gradingMode,
      });
      setBanner({ type: 'success', text: res.data?.message || 'Student paper checked.' });
      setLastResult(res.data?.submission || null);
      await loadOmrData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to check student paper.',
      });
    } finally {
      setChecking(false);
    }
  }

  async function handleDeletePaper(id) {
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/omr/papers/${id}`);
      setBanner({ type: 'success', text: res.data?.message || 'OMR paper deleted.' });
      if (String(selectedPaperId) === String(id)) setSelectedPaperId('');
      await loadOmrData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete OMR paper.',
      });
    }
  }

  const sheetItems = useMemo(() => {
    if (keyDraft.length > 0) return keyDraft;
    const count = activePaper ? activePaper.totalQuestions : Number(totalQuestions) || 20;
    return Array.from({ length: count }, (_, idx) => makeBlankKeyItem(idx + 1));
  }, [keyDraft, activePaper, totalQuestions]);

  return (
    <PortalLayout title="Admin — BISE Swat OMR & Question System" navItems={ADMIN_NAV}>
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

        {/* 1. Create OMR / Objective Paper */}
        <form
          onSubmit={handleCreatePaper}
          className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <PlusCircle size={18} className="text-blue-950" />
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  1. Create Swat Board Pattern MCQ & OMR Paper
                </h2>
                <p className="text-xs text-slate-500">
                  Generate questions + answer key, print the paper, upload student papers, and grade.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={printMode}
                onChange={(e) => setPrintMode(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium"
              >
                <option value="question_paper">Print: Question Paper + Bubbles</option>
                <option value="bubbles_only">Print: OMR Bubble Sheet Only</option>
              </select>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                <Printer size={15} />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Paper Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subject *
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Academic Wing
              </label>
              <select
                value={wing}
                onChange={(e) => {
                  setWing(e.target.value);
                  setProgramOrClass('');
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
                Class / Program *
              </label>
              {programOptions.length > 0 ? (
                <select
                  value={programOrClass || programOptions[0]}
                  onChange={(e) => setProgramOrClass(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                >
                  {programOptions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={programOrClass}
                  onChange={(e) => setProgramOrClass(e.target.value)}
                  placeholder="e.g. 10th / FSc Part-I"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Total MCQs (5–150)
              </label>
              <input
                type="number"
                min="5"
                max="150"
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Marks / Question
              </label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                value={marksPerQuestion}
                onChange={(e) => setMarksPerQuestion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Wrong Deduction
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={wrongDeduction}
                onChange={(e) => setWrongDeduction(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Session Year
              </label>
              <input
                type="text"
                value={sessionYear}
                onChange={(e) => setSessionYear(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-blue-950 hover:bg-blue-900 text-white px-5 py-2 text-xs sm:text-sm font-semibold disabled:opacity-60"
            >
              {creating ? 'Creating Paper...' : 'Generate Paper'}
            </button>
          </div>
        </form>

        {/* Active Paper Selector */}
        <div className="no-print bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCheck2 size={18} className="text-blue-950" />
            <span className="text-xs sm:text-sm font-bold text-slate-900">
              Active OMR Paper ({papers.length}):
            </span>
          </div>
          {loading ? (
            <span className="text-xs text-slate-500">Loading papers...</span>
          ) : papers.length === 0 ? (
            <span className="text-xs text-slate-500">Create a paper above to begin.</span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedPaperId}
                onChange={(e) => setSelectedPaperId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm"
              >
                {papers.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.paperCode} — {p.subject} ({p.programOrClass} • {p.totalQuestions} Qs)
                  </option>
                ))}
              </select>
              {activePaper && (
                <button
                  type="button"
                  onClick={() => handleDeletePaper(activePaper._id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 px-3 py-1.5 text-xs font-semibold"
                >
                  <Trash2 size={14} /> Delete Paper
                </button>
              )}
            </div>
          )}
        </div>

        {/* 2. Swat Board Question Paper & Bubble Sheet Preview */}
        <div className="bg-white rounded-xl border-2 border-blue-950 p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b-2 border-blue-950 pb-3">
            <img
              src={COLLEGE_INFO.logoPath}
              alt="Crown College Logo"
              className="w-14 h-14 rounded-full border border-slate-300 bg-white p-1 object-contain shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="text-center flex-1">
              <h3 className="text-base sm:text-lg font-extrabold text-blue-950 uppercase">
                {COLLEGE_INFO.name}
              </h3>
              <p className="text-[11px] text-slate-600">{COLLEGE_INFO.address}</p>
              <p className="mt-1 inline-block rounded bg-blue-950 text-white px-2.5 py-0.5 text-[11px] font-bold uppercase">
                {printMode === 'question_paper'
                  ? 'Objective Question & OMR Sheet • BISE Swat Pattern'
                  : 'OMR Objective Answer Sheet • BISE Swat Pattern'}
              </p>
            </div>
            <div className="text-right text-xs text-slate-700 shrink-0">
              <p className="font-bold">{activePaper?.paperCode || 'PREVIEW'}</p>
              <p>Total Qs: {sheetItems.length}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-300 rounded-lg p-3 bg-slate-50">
            <div>
              <span className="text-slate-500">Paper:</span>{' '}
              <span className="font-bold text-slate-900">{activePaper?.title || title}</span>
            </div>
            <div>
              <span className="text-slate-500">Subject:</span>{' '}
              <span className="font-bold text-slate-900">{activePaper?.subject || subject}</span>
            </div>
            <div>
              <span className="text-slate-500">Class:</span>{' '}
              <span className="font-bold text-slate-900">
                {activePaper?.programOrClass || programOrClass || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Roll / Reg #:</span>{' '}
              <span className="font-mono font-bold text-slate-900">____________</span>
            </div>
          </div>

          {printMode === 'question_paper' ? (
            <div className="space-y-3 text-xs">
              {sheetItems.map((q) => (
                <div
                  key={q.questionNumber}
                  className="border border-slate-200 rounded-lg p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold text-slate-900">
                      Q{q.questionNumber}.{' '}
                      <span className="font-semibold">
                        {q.questionText || `Question ${q.questionNumber} statement`}
                      </span>
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {OPTIONS.map((opt) => (
                        <span
                          key={opt}
                          className="w-6 h-6 rounded-full border border-slate-700 flex items-center justify-center font-bold text-[11px]"
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-4 text-slate-700">
                    <p>
                      <strong>(A)</strong> {q.optionA}
                    </p>
                    <p>
                      <strong>(B)</strong> {q.optionB}
                    </p>
                    <p>
                      <strong>(C)</strong> {q.optionC}
                    </p>
                    <p>
                      <strong>(D)</strong> {q.optionD}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {sheetItems.map((q) => (
                <div
                  key={q.questionNumber}
                  className="flex items-center justify-between border border-slate-300 rounded-lg px-3 py-1.5"
                >
                  <span className="font-bold text-slate-800">Q{q.questionNumber}.</span>
                  <div className="flex items-center gap-2">
                    {OPTIONS.map((opt) => (
                      <span
                        key={opt}
                        className="w-6 h-6 rounded-full border border-slate-700 flex items-center justify-center font-semibold text-[11px]"
                      >
                        {opt}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Questions & Master Answer Key Editor */}
        {activePaper && (
          <div className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  2. Question Paper Text, Options (A–D) & Master Answer Key ({activePaper.paperCode})
                </h3>
                <p className="text-xs text-slate-500">
                  Write each question and option text, select the correct key bubble, and save.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveKey}
                disabled={savingKey}
                className="rounded-lg bg-blue-950 hover:bg-blue-900 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {savingKey ? 'Saving...' : 'Save Questions & Answer Key'}
              </button>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1 text-xs">
              {keyDraft.map((item, idx) => (
                <div
                  key={item.questionNumber}
                  className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-blue-950">Q{item.questionNumber}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-600 mr-1">
                        Correct Key:
                      </span>
                      {OPTIONS.map((opt) => {
                        const active = item.correctOption === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleKeyFieldChange(idx, 'correctOption', opt)}
                            className={`w-6 h-6 rounded-full text-[11px] font-bold border ${
                              active
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={item.questionText}
                    onChange={(e) => handleKeyFieldChange(idx, 'questionText', e.target.value)}
                    placeholder={`Enter question ${item.questionNumber} statement (Swat Board style)...`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={item.optionA}
                      onChange={(e) => handleKeyFieldChange(idx, 'optionA', e.target.value)}
                      placeholder="Option A"
                      className="rounded border border-slate-300 bg-white px-2.5 py-1"
                    />
                    <input
                      type="text"
                      value={item.optionB}
                      onChange={(e) => handleKeyFieldChange(idx, 'optionB', e.target.value)}
                      placeholder="Option B"
                      className="rounded border border-slate-300 bg-white px-2.5 py-1"
                    />
                    <input
                      type="text"
                      value={item.optionC}
                      onChange={(e) => handleKeyFieldChange(idx, 'optionC', e.target.value)}
                      placeholder="Option C"
                      className="rounded border border-slate-300 bg-white px-2.5 py-1"
                    />
                    <input
                      type="text"
                      value={item.optionD}
                      onChange={(e) => handleKeyFieldChange(idx, 'optionD', e.target.value)}
                      placeholder="Option D"
                      className="rounded border border-slate-300 bg-white px-2.5 py-1"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Student Paper Upload, Answer Bubbling & Two-Option Grading */}
        {activePaper && (
          <form
            onSubmit={handleCheckSheet}
            className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div className="flex items-center gap-2">
                <CheckSquare size={18} className="text-blue-950" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    3. Upload Student Paper & Check Against Answer Key
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select student, upload their paper sheet, mark answers, and choose how to save.
                  </p>
                </div>
              </div>
              <button
                type="submit"
                disabled={checking || students.length === 0}
                className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {checking ? 'Checking...' : 'Check & Save Result'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student *</label>
                <select
                  value={studentUserId}
                  onChange={(e) => setStudentUserId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  {students.map((st) => (
                    <option key={st.studentUserId} value={st.studentUserId}>
                      {st.regNumber} — {st.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Roll # (optional)
                </label>
                <input
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="Auto from profile if blank"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Upload Student Paper (Image / PDF)
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-400 bg-slate-50 px-3 py-2 cursor-pointer hover:bg-slate-100">
                  <Upload size={14} className="text-blue-950 shrink-0" />
                  <span className="truncate text-slate-700">
                    {uploadedPaperName || 'Choose student paper file...'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handlePaperFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Grading / Save Option *
                </label>
                <select
                  value={gradingMode}
                  onChange={(e) => setGradingMode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-semibold text-blue-950"
                >
                  <option value="direct_subject_objective">
                    Direct Grading — {activePaper.subject} (Objective Part)
                  </option>
                  <option value="performance_review">
                    Save to Student Performance Review
                  </option>
                </select>
              </div>
            </div>

            {uploadedPaperUrl && uploadedPaperUrl.startsWith('data:image/') && (
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Uploaded Paper Preview: {uploadedPaperName}
                </p>
                <img
                  src={uploadedPaperUrl}
                  alt="Uploaded Student Paper"
                  className="max-h-64 rounded border border-slate-300 object-contain bg-white"
                />
              </div>
            )}

            {lastResult && (
              <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-xs text-sky-950 flex flex-wrap gap-4">
                <span>
                  <strong>Score:</strong> {lastResult.score}/{lastResult.maxScore}
                </span>
                <span>
                  <strong>Correct:</strong> {lastResult.correctCount}
                </span>
                <span>
                  <strong>Wrong:</strong> {lastResult.wrongCount}
                </span>
                <span>
                  <strong>Blank:</strong> {lastResult.unansweredCount}
                </span>
                <span>
                  <strong>Grade:</strong> {lastResult.grade} ({lastResult.percentage}%)
                </span>
                <span>
                  <strong>Saved As:</strong>{' '}
                  {lastResult.gradingMode === 'performance_review'
                    ? 'Student Performance Review'
                    : `Direct ${activePaper.subject} Objective`}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2 max-h-72 overflow-y-auto pr-1 text-xs">
              {studentAnswers.map((ans, idx) => (
                <div
                  key={ans.questionNumber}
                  className="flex items-center justify-between border border-slate-200 rounded-lg px-2.5 py-1.5"
                >
                  <span className="font-bold">Q{ans.questionNumber}</span>
                  <div className="flex gap-1">
                    {OPTIONS.map((opt) => {
                      const selected = ans.selectedOption === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setStudentAnswers((prev) =>
                              prev.map((a, i) =>
                                i === idx
                                  ? { ...a, selectedOption: selected ? '' : opt }
                                  : a
                              )
                            )
                          }
                          className={`w-6 h-6 rounded-full text-[11px] font-bold border ${
                            selected
                              ? 'bg-blue-950 text-white border-blue-950'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </form>
        )}

        {/* 5. Checked Sheets Table */}
        {activePaper && (
          <div className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Checked Student Papers — {activePaper.paperCode} ({activePaper.submissions?.length || 0})
            </h3>
            {!activePaper.submissions || activePaper.submissions.length === 0 ? (
              <p className="text-xs text-slate-500">No student papers checked yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b text-slate-700">
                      <th className="py-2 px-2.5">Student</th>
                      <th className="py-2 px-2.5">Reg #</th>
                      <th className="py-2 px-2.5">Uploaded File</th>
                      <th className="py-2 px-2.5">Mode</th>
                      <th className="py-2 px-2.5">Score</th>
                      <th className="py-2 px-2.5">%</th>
                      <th className="py-2 px-2.5">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {activePaper.submissions.map((sub) => (
                      <tr key={sub._id || sub.studentUser}>
                        <td className="py-2 px-2.5 font-semibold text-slate-900">
                          {sub.studentName}
                        </td>
                        <td className="py-2 px-2.5 font-mono">{sub.regNumber || '—'}</td>
                        <td className="py-2 px-2.5">{sub.uploadedPaperName || 'Bubbles Only'}</td>
                        <td className="py-2 px-2.5">
                          {sub.gradingMode === 'performance_review'
                            ? 'Performance Review'
                            : 'Direct Objective'}
                        </td>
                        <td className="py-2 px-2.5 font-bold text-blue-950">
                          {sub.score}/{sub.maxScore}
                        </td>
                        <td className="py-2 px-2.5">{sub.percentage}%</td>
                        <td className="py-2 px-2.5 font-bold">{sub.grade}</td>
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

export default AdminOmrPage;