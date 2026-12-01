import React, { useEffect, useState } from 'react';
import { BookOpen, ClipboardList, CalendarDays, FileSpreadsheet, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';

const CATEGORIES = [
  { key: 'diary', label: 'Daily Diary', icon: BookOpen },
  { key: 'homework', label: 'Homework', icon: ClipboardList },
  { key: 'class_schedule', label: 'Class Schedule', icon: CalendarDays },
  { key: 'test_schedule', label: 'Test Schedule', icon: FileSpreadsheet },
];

export default function TeacherAcademicsSection() {
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [category, setCategory] = useState('diary');
  const [programOrClass, setProgramOrClass] = useState('');
  const [section, setSection] = useState('');
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [scheduleDay, setScheduleDay] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [totalMarks, setTotalMarks] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  async function loadTeacherMetaAndItems(activeCat = filterCategory) {
    setLoading(true);
    try {
      const [classesRes, itemsRes] = await Promise.allSettled([
        axiosClient.get('/attendance/teacher/classes'),
        axiosClient.get(`/academics${activeCat ? `?category=${encodeURIComponent(activeCat)}` : ''}`),
      ]);

      if (classesRes.status === 'fulfilled') {
        const clsList = Array.isArray(classesRes.value?.data?.assignedClasses)
          ? classesRes.value.data.assignedClasses.filter(Boolean)
          : [];
        const subList = Array.isArray(classesRes.value?.data?.assignedSubjects)
          ? classesRes.value.data.assignedSubjects.filter(Boolean)
          : [];

        setAssignedClasses(clsList);
        setAssignedSubjects(subList);

        setProgramOrClass((prev) => {
          if (prev && clsList.includes(prev)) return prev;
          return clsList[0] || '';
        });

        setSubject((prev) => {
          if (prev) return prev;
          return subList[0] || '';
        });
      }

      if (itemsRes.status === 'fulfilled') {
        setItems(itemsRes.value?.data?.items || []);
      }
    } catch (err) {
      console.error('Failed to load teacher academic data:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTeacherMetaAndItems(filterCategory);
  }, [filterCategory]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!programOrClass.trim() || !subject.trim() || !title.trim()) {
      setFeedback({ type: 'error', text: 'Class/Program, Subject, and Title are required.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await axiosClient.post('/academics', {
        category,
        programOrClass: programOrClass.trim(),
        section: section.trim(),
        subject: subject.trim(),
        title: title.trim(),
        description: description.trim(),
        targetDate: targetDate.trim(),
        scheduleDay: scheduleDay.trim(),
        scheduleTime: scheduleTime.trim(),
        totalMarks: totalMarks !== '' ? Number(totalMarks) : null,
      });
      setFeedback({ type: 'success', text: res.data?.message || 'Published successfully.' });
      setTitle('');
      setDescription('');
      setTotalMarks('');
      loadTeacherMetaAndItems(filterCategory);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to publish academic item.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    try {
      await axiosClient.delete(`/academics/${id}`);
      setItems((prev) => prev.filter((it) => it._id !== id));
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not delete item.',
      });
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-xs sm:text-sm font-medium border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Publish Diary, Homework & Schedules
            </h3>
            <p className="text-xs text-slate-500">
              Items published here sync directly with students in the matching class (blank section = all sections).
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    active
                      ? 'bg-blue-950 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon size={14} />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Class / Program
            </label>
            {assignedClasses.length > 0 ? (
              <select
                required
                value={programOrClass}
                onChange={(e) => setProgramOrClass(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
              >
                {assignedClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                required
                value={programOrClass}
                onChange={(e) => setProgramOrClass(e.target.value)}
                placeholder="No assigned classes found"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            )}
            <p className="text-[11px] text-slate-400 mt-1">
              Showing classes assigned to your teacher profile.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Section (Optional)
            </label>
            <input
              type="text"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              placeholder="e.g., A or Blue (blank = all sections)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Type subject or pick below"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
            {assignedSubjects.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {assignedSubjects.map((sub) => {
                  const selected = subject.trim().toLowerCase() === sub.toLowerCase();
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSubject(sub)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
                        selected
                          ? 'bg-blue-950 text-white border-blue-950'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Title / Topic
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === 'diary'
                  ? 'e.g., Chapter 4 Newton Laws Lecture & Notes'
                  : category === 'homework'
                  ? 'e.g., Exercise 4.2 Q1–Q6 Homework'
                  : category === 'test_schedule'
                  ? 'e.g., Weekly Physics Quiz — Chapter 4'
                  : 'e.g., Physics Period — Lab Hall 2'
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {category === 'homework'
                ? 'Due Date'
                : category === 'test_schedule'
                ? 'Test Date'
                : 'Date (Optional)'}
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
            />
          </div>
        </div>

        {(category === 'class_schedule' || category === 'test_schedule') && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Day (e.g., Monday)
              </label>
              <input
                type="text"
                value={scheduleDay}
                onChange={(e) => setScheduleDay(e.target.value)}
                placeholder="Monday"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Time Slot
              </label>
              <input
                type="text"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                placeholder="09:00 AM - 09:45 AM"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            {category === 'test_schedule' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Marks
                </label>
                <input
                  type="number"
                  min="1"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  placeholder="e.g., 20"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Details / Instructions
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Write diary notes, homework instructions, or schedule details..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
        >
          {submitting ? 'Publishing...' : 'Publish to Class'}
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            Published Academic Items ({items.length})
          </h3>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="">All Categories</option>
            <option value="diary">Daily Diary</option>
            <option value="homework">Homework</option>
            <option value="class_schedule">Class Schedule</option>
            <option value="test_schedule">Test Schedule</option>
          </select>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-4">Loading academic items...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            No diary, homework, or schedule items published yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div
                key={item._id}
                className="py-3 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-900 text-[11px] font-bold uppercase">
                      {item.category.replace('_', ' ')}
                    </span>
                    <span className="text-xs font-bold text-slate-800">
                      {item.programOrClass}
                      {item.section ? ` (Section ${item.section})` : ' (All Sections)'} •{' '}
                      {item.subject}
                    </span>
                    {item.targetDate && (
                      <span className="text-[11px] text-slate-500">Date: {item.targetDate}</span>
                    )}
                    {(item.scheduleDay || item.scheduleTime) && (
                      <span className="text-[11px] text-slate-500">
                        {[item.scheduleDay, item.scheduleTime].filter(Boolean).join(' • ')}
                      </span>
                    )}
                    {item.totalMarks ? (
                      <span className="text-[11px] font-semibold text-amber-800">
                        Marks: {item.totalMarks}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-900">{item.title}</p>
                  {item.description && (
                    <p className="text-xs text-slate-600">{item.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(item._id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Delete item"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}