import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, ErrorAlert } from '../components/StateViews';

const COLUMNS = ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Rework', 'Done'];

export const KanbanPage = () => {
  const { lastEvent } = useSocket();
  const [tasks, setTasks] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [selectedSprint, setSelectedSprint] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState(null);

  const loadBoard = async () => {
    try {
      setError('');
      const params = { limit: 100 };
      if (selectedSprint) params.sprint = selectedSprint;
      const [tRes, sRes] = await Promise.all([api.get('/tasks', { params }), api.get('/sprints')]);
      setTasks(tRes.data.tasks || []);
      setSprints(sRes.data.sprints || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Kanban board.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBoard();
  }, [selectedSprint, lastEvent]);

  const handleDrop = async (targetCol) => {
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t._id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetCol) return;

    try {
      setError('');
      await api.patch(`/tasks/${task._id}/status`, { status: targetCol });
      await loadBoard();
    } catch (err) {
      setError(err.response?.data?.message || `Cannot move ${task.taskCode} to ${targetCol}.`);
    }
  };

  if (loading) return <LoadingState label="Loading Kanban board..." />;

  const mapToColumn = (task) => {
    if (task.status === 'Pending') return 'To Do';
    if (task.status === 'Completed') return 'Done';
    return task.status;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Kanban Board</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drag and drop tasks across workflow stages. QA Sign-off & workflow rules are enforced automatically.
          </p>
        </div>
        <select
          aria-label="Filter board by sprint"
          className="input-field max-w-xs"
          value={selectedSprint}
          onChange={(e) => setSelectedSprint(e.target.value)}
        >
          <option value="">All Sprints & Tasks</option>
          {sprints.map((s) => (
            <option key={s._id} value={s._id}>
              {s.sprintId}: {s.name} ({s.state})
            </option>
          ))}
        </select>
      </div>

      <ErrorAlert message={error} />

      <div className="flex gap-4 overflow-x-auto pb-4">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => mapToColumn(t) === col);
          return (
            <div
              key={col}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(col)}
              className="w-72 shrink-0 card p-3 bg-slate-100/70 dark:bg-slate-900/80 flex flex-col gap-2.5 min-h-[420px]"
            >
              <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {col}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 font-semibold">
                  {colTasks.length}
                </span>
              </div>

              {colTasks.map((t) => (
                <div
                  key={t._id}
                  draggable
                  onDragStart={() => setDraggedTaskId(t._id)}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 shadow-sm cursor-grab active:cursor-grabbing space-y-2 hover:border-indigo-400 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs">
                    <Link
                      to={`/tasks/${t._id}`}
                      className="font-mono font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {t.taskCode}
                    </Link>
                    <StatusBadge value={t.priority} />
                  </div>
                  <Link to={`/tasks/${t._id}`} className="text-sm font-medium block hover:underline">
                    {t.title}
                  </Link>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span>{t.assignee?.name || 'Unassigned'}</span>
                    {t.qaRequired && (
                      <span className={t.qaSignedOff ? 'text-emerald-600' : 'text-amber-600'}>
                        {t.qaSignedOff ? 'QA Signed' : 'QA Req'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};
