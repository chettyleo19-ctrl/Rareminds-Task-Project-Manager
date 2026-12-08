import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Sun, Moon } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { ErrorAlert } from '../components/StateViews';

const DEMO_USERS = [
  { label: 'Manager', email: 'manager@demo.local' },
  { label: 'User (MVP)', email: 'user@demo.local' },
  { label: 'Developer', email: 'dev@demo.local' },
  { label: 'QA Tester', email: 'qa@demo.local' },
  { label: 'Project Manager', email: 'pm@demo.local' },
];

export const LoginPage = () => {
  const { login, loading } = useAuthStore();
  const { darkMode, toggleDarkMode } = useThemeStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      setValidationError('Password must be at least 6 characters.');
      return;
    }

    try {
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      setValidationError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <button
        type="button"
        onClick={toggleDarkMode}
        aria-label="Toggle dark mode"
        className="fixed top-4 right-4 p-2.5 rounded-lg card text-slate-600 dark:text-slate-300"
      >
        {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="w-full max-w-md card p-6 sm:p-8 space-y-6">
        <div className="text-center">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white font-extrabold flex items-center justify-center mx-auto mb-3">
            CT
          </div>
          <h1 className="text-2xl font-bold">Welcome Back</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Sign in to Collaborative Task Manager
          </p>
        </div>

        <ErrorAlert message={validationError} />

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              className="input-field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="input-field"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" disabled={loading} className="w-full btn-primary py-2.5">
            <LogIn className="w-4 h-4" />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Quick-fill seeded demo account email (enter seeded password):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_USERS.map((d) => (
              <button
                key={d.email}
                type="button"
                onClick={() => setEmail(d.email)}
                className="text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-300"
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
};
