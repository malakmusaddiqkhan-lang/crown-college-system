import React from 'react';

const STYLES = {
  active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  inactive: 'bg-rose-100 text-rose-800 border-rose-200',
  admin: 'bg-blue-950 text-white border-blue-950',
  teacher: 'bg-sky-100 text-sky-900 border-sky-200',
  student: 'bg-indigo-100 text-indigo-900 border-indigo-200',
  accountant: 'bg-amber-100 text-amber-900 border-amber-200',
};

const StatusBadge = ({ label, variant = 'active' }) => {
  const cls = STYLES[variant] || STYLES.active;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {label}
    </span>
  );
};

export default StatusBadge;