import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  ArrowRight,
  FlaskConical,
  Bug,
  Layers,
} from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, EmptyState, ErrorAlert } from '../components/StateViews';
import { AnalyticsCharts } from '../components/AnalyticsCharts';

export const DashboardPage = () => {
  const { user } = useAuthStore();
  const { lastEvent } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusUpdatingId, setStatusUpdatingId] = useState('');

  const fetchDashboard = async () => {
    try {
      setError('');
      const res = await api.get('/dashboard/summary');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [lastEvent]);

  const handleQuickStatus = async (taskId, status) => {
    try {
      setStatusUpdatingId(taskId);
      await api.patch(`/tasks/${taskId}/status`, { status });
      await fetchDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update task status.');
    } finally {
      setStatusUpdatingId('');
    }
  };

  if (loading) return <LoadingState label="Loading dashboard..." />;

  const isManager = ['Manager', 'Project Manager'].includes(user?.role);
  const isDeveloper = user?.role === 'Developer';
  const isQA = user?.role === 'QA Tester';
  const isStandardUser = user?.role === 'User';

  const stats = data?.stats || {};
  const myAssigned = data?.myAssignedTasks || [];
  const createdByMe = data?.createdByMeTasks || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Signed in as <span className="font-semibold text-indigo-600 dark:text-indigo-400">{user?.name}</span> ({user?.role})
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/tasks" className="btn-primary">
            Manage Tasks <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <ErrorAlert message={error} onRetry={fetchDashboard} />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <ListTodo className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Assigned to Me</p>
            <p className="text-xl font-bold">{stats.assignedTotal ?? 0}</p>
          </div>
        </div>

        {isManager && (
          <div className="card p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Created by Me</p>
              <p className="text-xl font-bold">{stats.createdByMeTotal ?? 0}</p>
            </div>
          </div>
        )}

        <div className="card p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isStandardUser ? 'Completed' : 'Total Completed'}
            </p>
            <p className="text-xl font-bold">
              {isStandardUser ? stats.completed ?? 0 : stats.completedCount ?? 0}
            </p>
          </div>
        </div>

        {!isStandardUser ? (
          <div className="card p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Overdue / Open Bugs</p>
              <p className="text-xl font-bold">
                {stats.overdueCount ?? 0} / {stats.openBugsCount ?? 0}
              </p>
            </div>
          </div>
        ) : (
          <div className="card p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">In Progress</p>
              <p className="text-xl font-bold">{stats.inProgress ?? 0}</p>
            </div>
          </div>
        )}
      </div>

      {/* CORE MVP SECTION 1: Tasks Assigned to Logged-in User */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold">Tasks Assigned to Me</h2>
          <Link to="/tasks" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
            View all
          </Link>
        </div>
        {myAssigned.length === 0 ? (
          <EmptyState
            title="No assigned tasks"
            description="Tasks assigned to you will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Due Date</th>
                  <th className="py-2">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myAssigned.slice(0, 8).map((t) => {
                  const statusOptions =
                    t.workflowType === 'development'
                      ? ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Done', 'Rework']
                      : ['Pending', 'In Progress', 'Completed'];
                  return (
                    <tr key={t._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        <Link to={`/tasks/${t._id}`} className="hover:underline">
                          {t.taskCode}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 font-medium">
                        <Link to={`/tasks/${t._id}`} className="hover:underline">
                          {t.title}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={t.priority} />
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={t.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-500">
                        {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5">
                        <select
                          aria-label={`Change status for ${t.taskCode}`}
                          disabled={statusUpdatingId === t._id}
                          value={t.status}
                          onChange={(e) => handleQuickStatus(t._id, e.target.value)}
                          className="input-field py-1 text-xs max-w-[150px]"
                        >
                          {statusOptions.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CORE MVP SECTION 2: Tasks Created by Manager */}
      {isManager && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Tasks Created by Me</h2>
            <Link to="/tasks" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
              Create / Manage
            </Link>
          </div>
          {createdByMe.length === 0 ? (
            <EmptyState
              title="No created tasks yet"
              description="Create a task in the Tasks page to assign it to team members."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Title</th>
                    <th className="py-2 pr-3">Assignee</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {createdByMe.slice(0, 8).map((t) => (
                    <tr key={t._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        <Link to={`/tasks/${t._id}`} className="hover:underline">
                          {t.taskCode}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 font-medium">
                        <Link to={`/tasks/${t._id}`} className="hover:underline">
                          {t.title}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        {t.assignee ? `${t.assignee.name} (${t.assignee.role})` : 'Unassigned'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={t.status} />
                      </td>
                      <td className="py-2.5 text-xs text-slate-500">
                        {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ADVANCED DEVELOPER QUEUE */}
      {(isDeveloper || isManager) && data?.developerView && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card p-4">
            <h3 className="text-sm font-semibold mb-2">Code Review Work</h3>
            {data.developerView.codeReviewTasks?.length === 0 ? (
              <p className="text-xs text-slate-400">No tasks in Code Review.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.developerView.codeReviewTasks.slice(0, 5).map((t) => (
                  <li key={t._id} className="flex justify-between items-center">
                    <Link to={`/tasks/${t._id}`} className="text-indigo-600 dark:text-indigo-400 hover:underline truncate">
                      {t.taskCode}: {t.title}
                    </Link>
                    <StatusBadge value={t.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold mb-2">Ready for QA Handoffs</h3>
            {data.developerView.readyForQaHandoffs?.length === 0 ? (
              <p className="text-xs text-slate-400">No tasks waiting for QA.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.developerView.readyForQaHandoffs.slice(0, 5).map((t) => (
                  <li key={t._id} className="flex justify-between items-center">
                    <Link to={`/tasks/${t._id}`} className="text-indigo-600 dark:text-indigo-400 hover:underline truncate">
                      {t.taskCode}: {t.title}
                    </Link>
                    <StatusBadge value={t.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card p-4">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
              <Bug className="w-4 h-4 text-rose-500" /> Defects Pending Fixes
            </h3>
            {data.developerView.defectsPendingFixes?.length === 0 ? (
              <p className="text-xs text-slate-400">No pending defects.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.developerView.defectsPendingFixes.slice(0, 5).map((b) => (
                  <li key={b._id} className="flex justify-between items-center gap-2">
                    <Link to="/bugs" className="text-rose-600 dark:text-rose-400 hover:underline truncate">
                      {b.bugId}: {b.title}
                    </Link>
                    <StatusBadge value={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ADVANCED QA QUEUE */}
      {(isQA || isManager) && data?.qaView && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-amber-500" /> QA Overview & Readiness
            </h2>
            <Link to="/qa" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
              Open QA Workspace
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
              <p className="text-lg font-bold">
                {data.qaView.requirementCoverage?.coveredRequirements}/
                {data.qaView.requirementCoverage?.totalRequirements}
              </p>
              <p className="text-[11px] text-slate-500">Reqs Covered</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40">
              <p className="text-lg font-bold text-amber-600">{data.qaView.readyForQaQueue?.length || 0}</p>
              <p className="text-[11px] text-slate-500">Ready for QA</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40">
              <p className="text-lg font-bold text-emerald-600">{data.qaView.testExecutionSummary?.Pass || 0}</p>
              <p className="text-[11px] text-slate-500">Passed Cases</p>
            </div>
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40">
              <p className="text-lg font-bold text-rose-600">{data.qaView.testExecutionSummary?.Fail || 0}</p>
              <p className="text-[11px] text-slate-500">Failed Cases</p>
            </div>
            <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-950/40">
              <p className="text-lg font-bold text-purple-600">{data.qaView.retestQueue?.length || 0}</p>
              <p className="text-[11px] text-slate-500">Retest Queue</p>
            </div>
          </div>
        </div>
      )}

      {/* Charts & Analytics (non-basic-User roles) */}
      {!isStandardUser && data?.charts && <AnalyticsCharts charts={data.charts} />}

      {/* Recent Activity Feed */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold">Recent Activity Logs</h2>
          <Link to="/activities" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
            Full history
          </Link>
        </div>
        {(data?.recentActivities || []).length === 0 ? (
          <p className="text-xs text-slate-400">No activity recorded yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {data.recentActivities.slice(0, 8).map((act) => (
              <li
                key={act._id}
                className="text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{act.summary}</span>
                </span>
                <span className="text-slate-400 shrink-0">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
