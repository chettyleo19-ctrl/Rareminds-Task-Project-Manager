import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bug as BugIcon, Plus } from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, ErrorAlert } from '../components/StateViews';

export const BugsPage = () => {
  const { user } = useAuthStore();
  const location = useLocation();
  const prefill = location.state?.prefill || null;

  const isQAorManager = ['QA Tester', 'Manager', 'Project Manager'].includes(user?.role);

  const [bugs, setBugs] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: prefill?.title || '',
    reproductionSteps: '1. Navigate to feature\n2. Perform action',
    expectedResult: prefill?.expectedResult || '',
    actualResult: prefill?.actualResult || '',
    severity: 'Major',
    priority: 'High',
    environment: prefill?.environment || 'QA',
    task: prefill?.task || '',
    requirement: prefill?.requirement || '',
    testCase: prefill?.testCase || '',
    testRun: prefill?.testRun || '',
    assignedDeveloper: '',
    evidence: prefill?.evidence || '',
  });

  const [fixState, setFixState] = useState({});

  const loadAll = async () => {
    try {
      setError('');
      const [bRes, tRes, uRes] = await Promise.all([
        api.get('/bugs'),
        api.get('/tasks', { params: { limit: 100 } }),
        api.get('/auth/users'),
      ]);
      setBugs(bRes.data.bugs || []);
      setTasks(tRes.data.tasks || []);
      setUsers(uRes.data.users || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load bugs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateBug = async (e) => {
    e.preventDefault();
    try {
      setError('');
      await api.post('/bugs', form);
      setForm({
        title: '',
        reproductionSteps: '',
        expectedResult: '',
        actualResult: '',
        severity: 'Major',
        priority: 'High',
        environment: 'QA',
        task: '',
        requirement: '',
        testCase: '',
        testRun: '',
        assignedDeveloper: '',
        evidence: '',
      });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to report bug.');
    }
  };

  const handleBugTransition = async (bugId, status) => {
    try {
      setError('');
      const extra = fixState[bugId] || {};
      await api.patch(`/bugs/${bugId}/status`, {
        status,
        fixNotes: extra.fixNotes,
        prLink: extra.prLink,
      });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update bug status.');
    }
  };

  if (loading) return <LoadingState label="Loading defect tracker..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BugIcon className="w-6 h-6 text-rose-600" /> Bug Tracking, Fixes & Retesting
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track defects from discovery through Developer fix to QA retest closure or reopening.
        </p>
      </div>

      <ErrorAlert message={error} />

      <form onSubmit={handleCreateBug} className="card p-5 space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Plus className="w-4 h-4 text-rose-600" /> Report New Bug
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Bug Summary *"
            className="input-field sm:col-span-2 text-xs"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <select
            className="input-field text-xs"
            value={form.task}
            onChange={(e) => setForm({ ...form, task: e.target.value })}
          >
            <option value="">Linked Task (Optional)</option>
            {tasks.map((t) => (
              <option key={t._id} value={t._id}>
                {t.taskCode}: {t.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            className="input-field text-xs"
            value={form.severity}
            onChange={(e) => setForm({ ...form, severity: e.target.value })}
          >
            {['Minor', 'Major', 'Critical', 'Blocker'].map((s) => (
              <option key={s} value={s}>
                Severity: {s}
              </option>
            ))}
          </select>
          <select
            className="input-field text-xs"
            value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value })}
          >
            {['Low', 'Medium', 'High', 'Critical'].map((p) => (
              <option key={p} value={p}>
                Priority: {p}
              </option>
            ))}
          </select>
          <select
            className="input-field text-xs"
            value={form.environment}
            onChange={(e) => setForm({ ...form, environment: e.target.value })}
          >
            {['Dev', 'QA', 'Staging', 'Production'].map((env) => (
              <option key={env} value={env}>
                Env: {env}
              </option>
            ))}
          </select>
          <select
            className="input-field text-xs"
            value={form.assignedDeveloper}
            onChange={(e) => setForm({ ...form, assignedDeveloper: e.target.value })}
          >
            <option value="">Assign Developer</option>
            {users
              .filter((u) => ['Developer', 'Manager', 'Project Manager', 'User'].includes(u.role))
              .map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <textarea
            rows={2}
            placeholder="Reproduction Steps *"
            className="input-field text-xs"
            value={form.reproductionSteps}
            onChange={(e) => setForm({ ...form, reproductionSteps: e.target.value })}
            required
          />
          <textarea
            rows={2}
            placeholder="Expected Result *"
            className="input-field text-xs"
            value={form.expectedResult}
            onChange={(e) => setForm({ ...form, expectedResult: e.target.value })}
            required
          />
          <textarea
            rows={2}
            placeholder="Actual Result & Evidence *"
            className="input-field text-xs"
            value={form.actualResult}
            onChange={(e) => setForm({ ...form, actualResult: e.target.value })}
            required
          />
        </div>

        <button type="submit" className="btn-primary text-xs">
          Submit Bug Report
        </button>
      </form>

      {/* Bug List */}
      <div className="space-y-3">
        {bugs.map((b) => (
          <div key={b._id} className="card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-rose-600">{b.bugId}</span>
                <h3 className="font-semibold text-sm">{b.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={b.severity} />
                <StatusBadge value={b.status} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-300">
              <p>
                <strong>Task:</strong> {b.task?.taskCode || '—'} | <strong>Env:</strong> {b.environment}
              </p>
              <p>
                <strong>Assigned Dev:</strong> {b.assignedDeveloper?.name || 'Unassigned'}
              </p>
              <p>
                <strong>Reported By:</strong> {b.reportedBy?.name}
              </p>
            </div>

            {b.fixNotes && (
              <p className="text-xs bg-slate-50 dark:bg-slate-800/60 p-2 rounded">
                <strong>Fix Notes:</strong> {b.fixNotes}{' '}
                {b.prLink && (
                  <a href={b.prLink} target="_blank" rel="noreferrer" className="text-indigo-600 underline ml-2">
                    PR Link
                  </a>
                )}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <input
                type="text"
                placeholder="Fix notes..."
                className="input-field text-xs max-w-xs"
                value={fixState[b._id]?.fixNotes || ''}
                onChange={(e) =>
                  setFixState((prev) => ({
                    ...prev,
                    [b._id]: { ...prev[b._id], fixNotes: e.target.value },
                  }))
                }
              />
              <input
                type="url"
                placeholder="PR Link"
                className="input-field text-xs max-w-xs"
                value={fixState[b._id]?.prLink || ''}
                onChange={(e) =>
                  setFixState((prev) => ({
                    ...prev,
                    [b._id]: { ...prev[b._id], prLink: e.target.value },
                  }))
                }
              />

              {['Open', 'Assigned', 'Reopened'].includes(b.status) && (
                <button
                  type="button"
                  onClick={() => handleBugTransition(b._id, 'In Progress')}
                  className="btn-secondary text-xs py-1.5"
                >
                  Start Fix
                </button>
              )}
              {['Open', 'Assigned', 'In Progress', 'Reopened'].includes(b.status) && (
                <button
                  type="button"
                  onClick={() => handleBugTransition(b._id, 'Ready for Retest')}
                  className="btn-primary text-xs py-1.5"
                >
                  Mark Fixed → Ready for Retest
                </button>
              )}
              {isQAorManager && ['Fixed', 'Ready for Retest'].includes(b.status) && (
                <>
                  <button
                    type="button"
                    onClick={() => handleBugTransition(b._id, 'Closed')}
                    className="btn-primary bg-emerald-600 hover:bg-emerald-700 text-xs py-1.5"
                  >
                    Retest Pass → Close
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBugTransition(b._id, 'Reopened')}
                    className="btn-secondary text-rose-600 text-xs py-1.5"
                  >
                    Retest Fail → Reopen
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
