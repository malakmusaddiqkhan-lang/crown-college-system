import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { COLLEGE_INFO } from '../../constants/collegeInfo';

const ROLE_REDIRECT = {
  admin: '/admin',
  teacher: '/teacher',
  student: '/student',
  accountant: '/accountant',
};

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await login(username, password);
      if (res?.success && res?.user?.role) {
        navigate(ROLE_REDIRECT[res.user.role] || '/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-950 via-blue-900 to-sky-900 flex flex-col justify-center px-4 py-8">
      <div className="max-w-md w-full mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* College Brand Header */}
        <div className="bg-slate-50 px-6 pt-7 pb-5 text-center border-b border-slate-200">
          <img
            src={COLLEGE_INFO.logoPath}
            alt="Crown College of Sciences Logo"
            className="w-20 h-20 mx-auto object-contain mb-3"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <h1 className="text-lg sm:text-xl font-extrabold text-blue-950 tracking-tight">
            {COLLEGE_INFO.name}
          </h1>
          <p className="text-xs text-slate-600 mt-1">{COLLEGE_INFO.address}</p>
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-900 text-[11px] font-semibold">
            <ShieldCheck size={14} />
            <span>Unified Campus Portal (Admin • Teacher • Student • Accountant)</span>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Portal Username / Registration ID
            </label>
            <div className="relative">
              <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username or Reg ID"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-950 hover:bg-blue-900 disabled:opacity-60 text-white font-semibold text-sm transition shadow-sm"
          >
            {submitting ? 'Signing In...' : 'Sign In to Portal'}
          </button>

          <p className="text-[11px] text-center text-slate-500 pt-1">
            Credentials are issued by the College Admin Office. Contact:{' '}
            <span className="font-medium text-slate-700">{COLLEGE_INFO.contacts[0]}</span>
          </p>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;