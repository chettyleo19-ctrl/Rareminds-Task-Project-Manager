import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  GitBranch,
  MessageSquare,
  AlertOctagon,
  CheckCircle2,
  ShieldCheck,
  History,
} from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, ErrorAlert } from '../components/StateViews';

export const TaskDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuthStore();
  const { lastEvent } = useSocket();

  const [task, setTask] = useState(null);
  const [subtasks, setSubtasks] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Form states
  const [commentText, setCommentText] = useState('');
  const [workHours, setWorkHours] = useState('');
  const [workNote, setWorkNote] = useState('');
  const [blockerTitle, setBlockerTitle] = useState('');
  const [codeBranch, setCodeBranch] = useState('');
  const [prLink, setPrLink] = useState('');
  const [commitLink, setCommitLink] = useState('');

  const loadTask = async () => {
    try {
      setError('');
      const { data } = await api.get(`/tasks/${id}`);
      setTask(data.task);
      setSubtasks(data.subtasks || []);
      setActivityLogs(data.activityLogs || []);
      setCodeBranch(data.task.codeBranch || '');
      setPrLink(data.task.prLink || '');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load task details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTask();
  }, [id, lastEvent]);

  const handleStatusChange = async (status) => {
    try {
      setError('');
      setActionMsg('');
      await api.patch(`/tasks/${id}/status`, { status });
      setActionMsg(`Status updated to ${status}`);
      await loadTask();
    } catch (err) {
      setError(err.response?.data?.message || 'Cannot transition task status.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      await api.post(`/tasks/${id}/comments`, { text: commentText });
      setCommentText('');
      await loadTask();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to post comment.');
    }
  };

  const handleLogWork = async (e) => {
    e.preventDefault();
    if (!workHours || Number(workHours) <= 0) return;
    try {
      await api.post(`/tasks/${id}/worklogs`, { hours: Number(workHours), note: workNote });
      setWorkHours('');
      setWorkNote('');
      await loadTask();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to log hours.');
    }
  };

  const handleAddBlocker = async (e) => {
    e.preventDefault();
    if (!blockerTitle.trim()) return;
    try {
      await api.post(`/tasks/${id}/blockers`, { title: blockerTitle });
      setBlockerTitle('');
      await loadTask();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add blocker.');
    }
  };

  const handleResolveBlocker = async (blockerId) => {
    try {
      await api.patch(`/tasks/${id}/blockers/${blockerId}/resolve`);
      await loadTask();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to resolve blocker.');
    }
  };

  const handleSaveDevLinks = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/tasks/${id}/dev-links`, {
        codeBranch,
        prLink,
        commitLink: commitLink.trim() || undefined,
      });
      setCommitLink('');
      setActionMsg('Branch and PR links updated.');
      await loadTask();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save dev links.');
    }
  };

  const handleQaSignOff = async () => {
    try {
      setError('');
      await api.post(`/qa/tasks/${id}/signoff`, {
        releaseVersion: task.releaseVersion || 'v1.0.0',
        environment: 'QA',
        autoComplete: true,
      });
      setActionMsg('QA Sign-Off recorded and task marked Done!');
      await loadTask();
    } catch (err) {
      setError(err.response?.data?.message || 'QA Sign-Off blocked.');
    }
  };

  if (loading) return <LoadingState label="Loading task details..." />;
  if (!task) return <ErrorAlert message={error || 'Task not found'} />;

  const isManager = ['Manager', 'Project Manager'].includes(user?.role);
  const isQA = user?.role === 'QA Tester';
  const isAssignee = task.assignee && task.assignee._id === user?._id;
  const statusOpts =
    task.workflowType === 'development'
      ? ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Rework', 'Done']
      : ['Pending', 'In Progress', 'Completed'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link to="/tasks" className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Tasks
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
              {task.taskCode}
            </span>
            <h1 className="text-xl font-bold">{task.title}</h1>
            <StatusBadge value={task.status} />
            <StatusBadge value={task.priority} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(isManager || isAssignee || isQA) && (
            <select
              aria-label="Update task status"
              value={task.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="input-field max-w-[170px]"
            >
              {statusOpts.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
          {(isQA || isManager) && task.qaRequired && !task.qaSignedOff && (
            <button type="button" onClick={handleQaSignOff} className="btn-primary">
              <ShieldCheck className="w-4 h-4" /> QA Sign-Off & Done
            </button>
          )}
        </div>
      </div>

      <ErrorAlert message={error} />
      {actionMsg && (
        <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {actionMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold">Description</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
              {task.description || 'No description provided.'}
            </p>
            {subtasks.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-semibold mb-2">Subtasks ({subtasks.length})</h3>
                <ul className="space-y-1.5">
                  {subtasks.map((st) => (
                    <li key={st._id} className="flex justify-between text-xs p-2 rounded bg-slate-50 dark:bg-slate-800/60">
                      <Link to={`/tasks/${st._id}`} className="text-indigo-600 dark:text-indigo-400 hover:underline">
                        {st.taskCode}: {st.title}
                      </Link>
                      <StatusBadge value={st.status} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Development Tracking Links */}
          {user?.role !== 'User' && (
            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-indigo-500" /> Code Branch, PR & Commits
              </h2>
              <form onSubmit={handleSaveDevLinks} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Branch (e.g. feat/TASK-001)"
                  className="input-field text-xs"
                  value={codeBranch}
                  onChange={(e) => setCodeBranch(e.target.value)}
                />
                <input
                  type="url"
                  placeholder="Pull Request URL"
                  className="input-field text-xs"
                  value={prLink}
                  onChange={(e) => setPrLink(e.target.value)}
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Commit SHA / URL"
                    className="input-field text-xs"
                    value={commitLink}
                    onChange={(e) => setCommitLink(e.target.value)}
                  />
                  <button type="submit" className="btn-secondary text-xs shrink-0">
                    Save
                  </button>
                </div>
              </form>
              {task.commitLinks?.length > 0 && (
                <div className="text-xs text-slate-500">
                  Commits: {task.commitLinks.join(', ')}
                </div>
              )}
            </div>
          )}

          {/* Blockers */}
          {user?.role !== 'User' && (
            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-rose-500" /> Blockers
              </h2>
              <form onSubmit={handleAddBlocker} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Describe blocker..."
                  className="input-field text-xs"
                  value={blockerTitle}
                  onChange={(e) => setBlockerTitle(e.target.value)}
                />
                <button type="submit" className="btn-secondary text-xs shrink-0">
                  Flag Blocker
                </button>
              </form>
              {(task.blockers || []).length > 0 && (
                <ul className="space-y-2">
                  {task.blockers.map((b) => (
                    <li key={b._id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
                      <div>
                        <span className="font-semibold">{b.title}</span>
                        <span className="ml-2 text-slate-400">
                          Owner: {b.owner?.name || 'Unassigned'}
                        </span>
                      </div>
                      {b.status === 'Open' ? (
                        <button
                          type="button"
                          onClick={() => handleResolveBlocker(b._id)}
                          className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                        >
                          Resolve
                        </button>
                      ) : (
                        <StatusBadge value="Closed" />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Comments */}
          <div className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-500" /> Progress Comments
            </h2>
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                placeholder="Write a progress note (use @name to mention)..."
                className="input-field text-xs"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <button type="submit" className="btn-primary text-xs shrink-0">
                Post
              </button>
            </form>
            <div className="space-y-2">
              {(task.comments || []).length === 0 ? (
                <p className="text-xs text-slate-400">No comments yet.</p>
              ) : (
                task.comments.map((c) => (
                  <div key={c._id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold">{c.user?.name || 'Member'}</span>
                      <span className="text-slate-400">{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{c.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Activity History */}
          <div className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-500" /> Task Activity History
            </h2>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-400">No activity recorded yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {activityLogs.map((log) => (
                  <li key={log._id} className="flex justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <span>{log.summary}</span>
                    <span className="text-slate-400 shrink-0">{new Date(log.createdAt).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Sidebar Metadata & Time Tracking */}
        <div className="space-y-5">
          <div className="card p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold">Task Info</h2>
            <div className="flex justify-between">
              <span className="text-slate-500">Assignee</span>
              <span className="font-medium">{task.assignee?.name || 'Unassigned'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Created By</span>
              <span className="font-medium">{task.createdBy?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Project</span>
              <span className="font-medium">{task.project ? `${task.project.projectCode} - ${task.project.name}` : '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Requirement</span>
              <span className="font-medium">{task.requirement?.requirementId || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Sprint</span>
              <span className="font-medium">{task.sprint?.sprintId || 'Backlog'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Start / Due</span>
              <span className="font-medium">
                {task.startDate ? new Date(task.startDate).toLocaleDateString() : '—'} /{' '}
                {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">QA Required</span>
              <span className="font-medium">{task.qaRequired ? 'Yes' : 'No'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">QA Signed Off</span>
              <span className="font-medium">
                {task.qaSignedOff ? `Yes (${task.qaSignedOffBy?.name || 'QA'})` : 'No'}
              </span>
            </div>
          </div>

          {user?.role !== 'User' && (
            <div className="card p-5 space-y-3 text-xs">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-500" /> Working Hours
              </h2>
              <p className="text-slate-500">
                Logged: <strong className="text-slate-900 dark:text-slate-100">{task.loggedHours || 0}h</strong> / Est:{' '}
                <strong>{task.estimatedHours || 0}h</strong>
              </p>
              <form onSubmit={handleLogWork} className="space-y-2">
                <input
                  type="number"
                  min="0.25"
                  step="0.25"
                  placeholder="Hours (e.g. 2.5)"
                  className="input-field text-xs"
                  value={workHours}
                  onChange={(e) => setWorkHours(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Work note"
                  className="input-field text-xs"
                  value={workNote}
                  onChange={(e) => setWorkNote(e.target.value)}
                />
                <button type="submit" className="w-full btn-secondary text-xs">
                  Log Hours
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
