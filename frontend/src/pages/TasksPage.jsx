import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Download, Trash2, Edit3, X } from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, EmptyState, ErrorAlert } from '../components/StateViews';

const INITIAL_FORM = {
  title: '',
  description: '',
  assignee: '',
  status: 'Pending',
  workflowType: 'basic',
  priority: 'Medium',
  startDate: '',
  dueDate: '',
  project: '',
  requirement: '',
  sprint: '',
  estimatedHours: 0,
  qaRequired: false,
  codeBranch: '',
};

export const TasksPage = () => {
  const { user } = useAuthStore();
  const { lastEvent } = useSocket();
  const isManager = ['Manager', 'Project Manager'].includes(user?.role);

  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [sprints, setSprints] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadTasks = async () => {
    try {
      setError('');
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const { data } = await api.get('/tasks', { params });
      setTasks(data.tasks || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  };

  const loadLookups = async () => {
    try {
      const [uRes, pRes, rRes, sRes] = await Promise.all([
        api.get('/auth/users'),
        api.get('/projects'),
        api.get('/requirements'),
        api.get('/sprints'),
      ]);
      setUsers(uRes.data.users || []);
      setProjects(pRes.data.projects || []);
      setRequirements(rRes.data.requirements || []);
      setSprints(sRes.data.sprints || []);
    } catch {
      // ignore optional lookups for non-managers
    }
  };

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    loadTasks();
  }, [page, statusFilter, priorityFilter, lastEvent]);

  const openCreateModal = () => {
    setEditingTask(null);
    setForm(INITIAL_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (t) => {
    setEditingTask(t);
    setForm({
      title: t.title || '',
      description: t.description || '',
      assignee: t.assignee?._id || '',
      status: t.status || 'Pending',
      workflowType: t.workflowType || 'basic',
      priority: t.priority || 'Medium',
      startDate: t.startDate ? t.startDate.slice(0, 10) : '',
      dueDate: t.dueDate ? t.dueDate.slice(0, 10) : '',
      project: t.project?._id || '',
      requirement: t.requirement?._id || '',
      sprint: t.sprint?._id || '',
      estimatedHours: t.estimatedHours || 0,
      qaRequired: Boolean(t.qaRequired),
      codeBranch: t.codeBranch || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    setFormError('');
    if (form.title.trim().length < 2) {
      setFormError('Task title must be at least 2 characters.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ...form,
        assignee: form.assignee || null,
        project: form.project || undefined,
        requirement: form.requirement || undefined,
        sprint: form.sprint || undefined,
        startDate: form.startDate || undefined,
        dueDate: form.dueDate || undefined,
        estimatedHours: Number(form.estimatedHours) || 0,
      };

      if (editingTask) {
        await api.put(`/tasks/${editingTask._id}`, payload);
      } else {
        await api.post('/tasks', payload);
      }
      setModalOpen(false);
      await loadTasks();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      setError('');
      await api.patch(`/tasks/${taskId}/status`, { status: newStatus });
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed.');
    }
  };

  const handleDelete = async (taskId, code) => {
    if (!window.confirm(`Delete task ${code}?`)) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete task.');
    }
  };

  const handleExportCsv = async () => {
    try {
      const response = await api.get('/tasks/export/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'tasks-export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setError('Failed to export CSV.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Task Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {user?.role === 'User'
              ? 'View your assigned tasks and update their status.'
              : 'Create, assign, filter, and track tasks across workflows.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleExportCsv} className="btn-secondary">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          {isManager && (
            <button type="button" onClick={openCreateModal} className="btn-primary">
              <Plus className="w-4 h-4" /> New Task
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadTasks();
          }}
          className="sm:col-span-2 flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search code, title, description..."
              className="input-field pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-secondary">
            Search
          </button>
        </form>

        <select
          aria-label="Filter by status"
          className="input-field"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          {['Pending', 'Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Rework', 'Completed', 'Done'].map(
            (s) => (
              <option key={s} value={s}>
                {s}
              </option>
            )
          )}
        </select>

        <select
          aria-label="Filter by priority"
          className="input-field"
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Priorities</option>
          {['Low', 'Medium', 'High', 'Critical'].map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <ErrorAlert message={error} onRetry={loadTasks} />

      {loading ? (
        <LoadingState label="Loading tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No tasks match your view"
          description={
            isManager
              ? 'Click "New Task" to create and assign a task.'
              : 'No tasks are currently assigned to you.'
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tasks.map((t) => {
                  const statusOpts =
                    t.workflowType === 'development'
                      ? ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Rework', 'Done']
                      : ['Pending', 'In Progress', 'Completed'];
                  const canChangeStatus =
                    isManager || (t.assignee && t.assignee._id === user?._id);

                  return (
                    <tr key={t._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-xs text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        <Link to={`/tasks/${t._id}`} className="hover:underline">
                          {t.taskCode}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <Link to={`/tasks/${t._id}`} className="font-medium hover:underline block">
                          {t.title}
                        </Link>
                        <div className="flex flex-wrap gap-1.5 mt-1 text-[11px] text-slate-500">
                          {t.sprint && <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{t.sprint.sprintId}</span>}
                          {t.requirement && <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{t.requirement.requirementId}</span>}
                          {t.qaRequired && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              QA {t.qaSignedOff ? '✓ Signed' : 'Required'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {t.assignee ? (
                          <span>
                            {t.assignee.name}{' '}
                            <span className="text-slate-400">({t.assignee.role})</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={t.priority} />
                      </td>
                      <td className="py-3 px-4">
                        {canChangeStatus ? (
                          <select
                            aria-label={`Status for ${t.taskCode}`}
                            value={t.status}
                            onChange={(e) => handleStatusChange(t._id, e.target.value)}
                            className="input-field py-1 text-xs max-w-[140px]"
                          >
                            {statusOpts.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StatusBadge value={t.status} />
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/tasks/${t._id}`}
                            className="px-2 py-1 text-xs rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400"
                          >
                            Details
                          </Link>
                          {isManager && (
                            <>
                              <button
                                type="button"
                                aria-label={`Edit ${t.taskCode}`}
                                onClick={() => openEditModal(t)}
                                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${t.taskCode}`}
                                onClick={() => handleDelete(t._id, t.taskCode)}
                                className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} tasks)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary py-1 px-3 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary py-1 px-3 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal (Managers) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="card w-full max-w-2xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingTask ? `Edit ${editingTask.taskCode}` : 'Create New Task'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ErrorAlert message={formError} />

            <form onSubmit={handleSaveTask} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Title *</label>
                <input
                  type="text"
                  className="input-field"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea
                  rows={3}
                  className="input-field"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Assignee</label>
                  <select
                    className="input-field"
                    value={form.assignee}
                    onChange={(e) => setForm({ ...form, assignee: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u._id} value={u._id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Workflow Mode</label>
                  <select
                    className="input-field"
                    value={form.workflowType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        workflowType: e.target.value,
                        status: e.target.value === 'development' ? 'To Do' : 'Pending',
                      })
                    }
                  >
                    <option value="basic">Basic MVP (Pending / In Progress / Completed)</option>
                    <option value="development">Development SDLC (Backlog → Ready for QA → Done)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Priority</label>
                  <select
                    className="input-field"
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  >
                    {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Status</label>
                  <select
                    className="input-field"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    {(form.workflowType === 'development'
                      ? ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Rework', 'Done']
                      : ['Pending', 'In Progress', 'Completed']
                    ).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Start Date</label>
                  <input
                    type="date"
                    className="input-field"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Due Date</label>
                  <input
                    type="date"
                    className="input-field"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium mb-1">Project (Optional)</label>
                  <select
                    className="input-field"
                    value={form.project}
                    onChange={(e) => setForm({ ...form, project: e.target.value })}
                  >
                    <option value="">None</option>
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.projectCode}: {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Requirement (Optional)</label>
                  <select
                    className="input-field"
                    value={form.requirement}
                    onChange={(e) => setForm({ ...form, requirement: e.target.value })}
                  >
                    <option value="">None</option>
                    {requirements.map((r) => (
                      <option key={r._id} value={r._id}>
                        {r.requirementId}: {r.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Sprint (Optional)</label>
                  <select
                    className="input-field"
                    value={form.sprint}
                    onChange={(e) => setForm({ ...form, sprint: e.target.value })}
                  >
                    <option value="">Backlog / Unassigned</option>
                    {sprints.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.sprintId}: {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-medium mb-1">Estimated Hours</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    className="input-field"
                    value={form.estimatedHours}
                    onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm mt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.qaRequired}
                    onChange={(e) => setForm({ ...form, qaRequired: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>QA Sign-Off Required before Done</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
