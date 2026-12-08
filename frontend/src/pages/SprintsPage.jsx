import React, { useEffect, useState } from 'react';
import { Plus, ArrowRight, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, ErrorAlert } from '../components/StateViews';

export const SprintsPage = () => {
  const { user } = useAuthStore();
  const isManager = ['Manager', 'Project Manager'].includes(user?.role);

  const [sprints, setSprints] = useState([]);
  const [projects, setProjects] = useState([]);
  const [backlogTasks, setBacklogTasks] = useState([]);
  const [selectedSprintSummary, setSelectedSprintSummary] = useState(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [targetSprintId, setTargetSprintId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    project: '',
    name: '',
    goal: '',
    startDate: '',
    endDate: '',
    state: 'Planned',
  });

  const loadData = async () => {
    try {
      setError('');
      const [sRes, pRes, bRes] = await Promise.all([
        api.get('/sprints'),
        api.get('/projects'),
        api.get('/tasks', { params: { sprint: 'backlog', limit: 100 } }),
      ]);
      const sprintList = sRes.data.sprints || [];
      setSprints(sprintList);
      setProjects(pRes.data.projects || []);
      setBacklogTasks(bRes.data.tasks || []);
      if (sprintList.length > 0 && !targetSprintId) {
        const active = sprintList.find((s) => s.state === 'Active') || sprintList[0];
        setTargetSprintId(active._id);
        loadSprintSummary(active._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load sprints.');
    } finally {
      setLoading(false);
    }
  };

  const loadSprintSummary = async (sprintId) => {
    if (!sprintId) return;
    try {
      const { data } = await api.get(`/sprints/${sprintId}/summary`);
      setSelectedSprintSummary(data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateSprint = async (e) => {
    e.preventDefault();
    try {
      await api.post('/sprints', form);
      setForm({ project: '', name: '', goal: '', startDate: '', endDate: '', state: 'Planned' });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create sprint.');
    }
  };

  const handleAllocateTasks = async () => {
    if (!targetSprintId || selectedTaskIds.length === 0) return;
    try {
      await api.post(`/sprints/${targetSprintId}/assign-tasks`, { taskIds: selectedTaskIds });
      setSelectedTaskIds([]);
      await loadData();
      await loadSprintSummary(targetSprintId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to assign tasks to sprint.');
    }
  };

  const handleSprintState = async (id, state) => {
    try {
      await api.put(`/sprints/${id}`, { state });
      await loadData();
      await loadSprintSummary(id);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update sprint state.');
    }
  };

  const handleCloseSprint = async (id) => {
    if (!window.confirm('Close this sprint? Unfinished tasks will return to Backlog.')) return;
    try {
      await api.post(`/sprints/${id}/close`, {});
      await loadData();
      await loadSprintSummary(id);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to close sprint.');
    }
  };

  if (loading) return <LoadingState label="Loading sprints & backlog..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Sprint Planning & Backlog</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Plan sprints, allocate backlog items, monitor assignee workload, and verify release readiness before sprint closure.
        </p>
      </div>

      <ErrorAlert message={error} />

      {isManager && (
        <form onSubmit={handleCreateSprint} className="card p-5 space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" /> Create Sprint
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Sprint Name (e.g. Sprint 2 - Checkout)"
              className="input-field"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <select
              className="input-field"
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value })}
            >
              <option value="">Project (Optional)</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.projectCode}: {p.name}
                </option>
              ))}
            </select>
            <select
              className="input-field"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            >
              {['Planned', 'Active', 'Closed'].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Sprint Goal"
              className="input-field"
              value={form.goal}
              onChange={(e) => setForm({ ...form, goal: e.target.value })}
            />
            <input
              type="date"
              className="input-field"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              required
            />
            <input
              type="date"
              className="input-field"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              required
            />
          </div>
          <button type="submit" className="btn-primary">
            Create Sprint
          </button>
        </form>
      )}

      {/* Sprints List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sprints.map((s) => (
          <div
            key={s._id}
            onClick={() => {
              setTargetSprintId(s._id);
              loadSprintSummary(s._id);
            }}
            className={`card p-4 cursor-pointer transition-all ${
              targetSprintId === s._id ? 'ring-2 ring-indigo-500' : ''
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                {s.sprintId}
              </span>
              <StatusBadge value={s.state} />
            </div>
            <h3 className="font-semibold text-base">{s.name}</h3>
            {s.goal && <p className="text-xs text-slate-500 mt-1">{s.goal}</p>}
            <p className="text-xs text-slate-400 mt-2">
              {new Date(s.startDate).toLocaleDateString()} – {new Date(s.endDate).toLocaleDateString()}
            </p>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span>
                Tasks: {s.taskStats?.completed || 0}/{s.taskStats?.total || 0} done
              </span>
              {isManager && s.state !== 'Closed' && (
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  {s.state === 'Planned' && (
                    <button
                      type="button"
                      onClick={() => handleSprintState(s._id, 'Active')}
                      className="text-emerald-600 font-semibold hover:underline"
                    >
                      Activate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCloseSprint(s._id)}
                    className="text-rose-600 font-semibold hover:underline"
                  >
                    Close Sprint
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Selected Sprint Readiness & Workload */}
      {selectedSprintSummary && (
        <div className="card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-base font-semibold">
              {selectedSprintSummary.sprint.sprintId}: {selectedSprintSummary.sprint.name} — Summary & Closure Readiness
            </h2>
            {selectedSprintSummary.readiness.canCloseCleanly ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                <CheckCircle2 className="w-4 h-4" /> Ready for Clean Closure
              </span>
            ) : (
              <span className="text-xs font-semibold text-amber-600">
                Unfinished: {selectedSprintSummary.readiness.unfinishedCount} | Pending QA:{' '}
                {selectedSprintSummary.readiness.pendingQaCount} | Unresolved Bugs:{' '}
                {selectedSprintSummary.readiness.unresolvedDefectsCount}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Assignee Workload</h3>
              <ul className="space-y-2 text-xs">
                {selectedSprintSummary.workload.map((w) => (
                  <li key={w.assignee._id} className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800/60">
                    <span className="font-medium">{w.assignee.name}</span>
                    <span>
                      {w.completedTasks}/{w.totalTasks} tasks | {w.loggedHours}h / {w.estimatedHours}h est
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                Sprint Tasks ({selectedSprintSummary.tasks.length})
              </h3>
              <ul className="space-y-2 text-xs max-h-56 overflow-y-auto">
                {selectedSprintSummary.tasks.map((t) => (
                  <li key={t._id} className="flex justify-between items-center p-2 rounded bg-slate-50 dark:bg-slate-800/60">
                    <span>
                      <strong>{t.taskCode}</strong>: {t.title}
                    </span>
                    <StatusBadge value={t.status} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Backlog Allocation */}
      <div className="card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="text-base font-semibold">Backlog ({backlogTasks.length} tasks)</h2>
          {isManager && targetSprintId && (
            <button
              type="button"
              disabled={selectedTaskIds.length === 0}
              onClick={handleAllocateTasks}
              className="btn-primary text-xs"
            >
              Move Selected ({selectedTaskIds.length}) to Sprint <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {backlogTasks.length === 0 ? (
          <p className="text-xs text-slate-400">Backlog is empty.</p>
        ) : (
          <ul className="space-y-2">
            {backlogTasks.map((t) => (
              <li key={t._id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  {isManager && (
                    <input
                      type="checkbox"
                      checked={selectedTaskIds.includes(t._id)}
                      onChange={(e) =>
                        setSelectedTaskIds((prev) =>
                          e.target.checked ? [...prev, t._id] : prev.filter((id) => id !== t._id)
                        )
                      }
                    />
                  )}
                  <span className="font-mono font-bold text-indigo-600">{t.taskCode}</span>
                  <span className="font-medium">{t.title}</span>
                </label>
                <StatusBadge value={t.priority} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
