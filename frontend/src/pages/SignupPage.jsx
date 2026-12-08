import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Sun, Moon } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { ErrorAlert } from '../components/StateViews';

const ROLES = ['User', 'Manager', 'Project Manager', 'Developer', 'QA Tester'];

export const SignupPage = () => {
  const { signup, loading } = useAuthStore();
  const { darkMode, toggleDarkMode } = useThemeStore();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'User',
  });
  const [validationError, setValidationError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    if (form.name.trim().length < 2) {
      setValidationError('Name must be at least 2 characters.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    if (form.password.length < 6) {
      setValidationError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setValidationError('Passwords do not match.');
      return;
    }

    try {
      await signup({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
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

      <div className="w-full max-w-md card p-6 sm:p-8 space-y-5">
        <div className="text-center">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white font-extrabold flex items-center justify-center mx-auto mb-3">
            CT
          </div>
          <h1 className="text-2xl font-bold">Create Account</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Join Collaborative Task Manager
          </p>
        </div>

        <ErrorAlert message={validationError} />

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <label htmlFor="signup-name" className="block text-xs font-medium mb-1">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              className="input-field"
              placeholder="Alex Rivera"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-medium mb-1">
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              className="input-field"
              placeholder="alex@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="signup-role" className="block text-xs font-medium mb-1">
              Role
            </label>
            <select
              id="signup-role"
              className="input-field"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-medium mb-1">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              className="input-field"
              placeholder="Minimum 6 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="signup-confirm" className="block text-xs font-medium mb-1">
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              className="input-field"
              placeholder="Re-enter password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              required
            />
          </div>

          <button type="submit" disabled={loading} className="w-full btn-primary py-2.5">
            <UserPlus className="w-4 h-4" />
            {loading ? 'Creating account...' : 'Sign Up'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
