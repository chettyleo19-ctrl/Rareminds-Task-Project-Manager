import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import api from '../api/client';
import { LoadingState, EmptyState, ErrorAlert } from '../components/StateViews';

export const ActivitiesPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = async () => {
    try {
      setError('');
      const { data } = await api.get('/activities', { params: { limit: 50 } });
      setLogs(data.logs || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load activity logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  if (loading) return <LoadingState label="Loading activity logs..." />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <History className="w-6 h-6 text-indigo-600" /> Activity & Audit History
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Complete history of task creation, assignment, status transitions, QA runs, bugs, and sign-offs.
        </p>
      </div>

      <ErrorAlert message={error} onRetry={loadLogs} />

      {logs.length === 0 ? (
        <EmptyState title="No activity logs yet" description="Actions taken across tasks will appear here." />
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {logs.map((log) => (
            <div key={log._id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
              <div>
                <span className="inline-block px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono mr-2">
                  {log.action}
                </span>
                <span className="font-medium text-sm">{log.summary}</span>
                <p className="text-slate-500 mt-0.5">
                  Actor: {log.actorName} ({log.actorRole}) • Entity: {log.entityType} {log.entityCode}
                </p>
              </div>
              <span className="text-slate-400 shrink-0">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
