import React, { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, ErrorAlert } from '../components/StateViews';

export const ReleasesPage = () => {
  const { user } = useAuthStore();
  const canSignOff = ['QA Tester', 'Manager', 'Project Manager'].includes(user?.role);

  const [tasks, setTasks] = useState([]);
  const [signOffs, setSignOffs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [releaseVersion, setReleaseVersion] = useState('v1.0.0');
  const [environment, setEnvironment] = useState('QA');

  const loadData = async () => {
    try {
      setError('');
      const [tRes, sRes] = await Promise.all([
        api.get('/tasks', { params: { qaRequired: 'true', limit: 100 } }),
        api.get('/qa/signoffs'),
      ]);
      setTasks(tRes.data.tasks || []);
      setSignOffs(sRes.data.signOffs || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load release sign-offs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSignOff = async (taskId) => {
    try {
      setError('');
      setSuccess('');
      const { data } = await api.post(`/qa/tasks/${taskId}/signoff`, {
        releaseVersion,
        environment,
        autoComplete: true,
      });
      setSuccess(data.message);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'QA Sign-Off blocked.');
    }
  };

  if (loading) return <LoadingState label="Loading QA sign-offs..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-600" /> QA Sign-Off & Release Readiness
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tasks marked QA-required can only be completed after all required tests pass and blocking bugs are closed.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            className="input-field text-xs w-28"
            value={releaseVersion}
            onChange={(e) => setReleaseVersion(e.target.value)}
            placeholder="Version"
          />
          <select
            className="input-field text-xs w-32"
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
          >
            {['Dev', 'QA', 'Production'].map((env) => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ErrorAlert message={error} />
      {success && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {success}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="text-base font-semibold">QA-Required Tasks</h2>
        <div className="space-y-2">
          {tasks.map((t) => (
            <div key={t._id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
              <div>
                <span className="font-mono font-bold text-indigo-600 mr-2">{t.taskCode}</span>
                <span className="font-semibold">{t.title}</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={t.status} />
                {t.qaSignedOff ? (
                  <span className="text-emerald-600 font-semibold">✓ QA Signed Off</span>
                ) : (
                  canSignOff && (
                    <button
                      type="button"
                      onClick={() => handleSignOff(t._id)}
                      className="btn-primary text-xs py-1 px-3"
                    >
                      Approve & Sign Off ({environment})
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-base font-semibold">Release Sign-Off Audit Log</h2>
        <div className="space-y-2 text-xs">
          {signOffs.map((so) => (
            <div key={so._id} className="flex justify-between items-center p-2.5 rounded border border-slate-100 dark:border-slate-800">
              <span>
                <strong>{so.task?.taskCode}</strong> ({so.releaseVersion} • {so.environment}) —{' '}
                {so.status} by {so.signedOffBy?.name}
              </span>
              <span className="text-slate-400">{new Date(so.signedOffAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
