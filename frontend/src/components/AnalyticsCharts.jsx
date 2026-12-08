import React from 'react';

export const AnalyticsCharts = ({ charts }) => {
  if (!charts) return null;
  const { workloadChart = [], sprintProgress = [], defectTrend = {} } = charts;

  const maxWorkload = Math.max(1, ...workloadChart.map((w) => w.assigned));
  const maxHours = Math.max(
    1,
    ...workloadChart.flatMap((w) => [w.estimatedHours || 0, w.loggedHours || 0])
  );
  const defectTotal = Math.max(
    1,
    (defectTrend.open || 0) +
      (defectTrend.fixedOrRetest || 0) +
      (defectTrend.reopened || 0) +
      (defectTrend.closed || 0)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Workload Graph */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold mb-1">Assignee Workload</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Assigned vs completed tasks per member</p>
        {workloadChart.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No workload data yet.</p>
        ) : (
          <div className="space-y-3">
            {workloadChart.slice(0, 6).map((w) => (
              <div key={w.name}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium truncate max-w-[180px]">{w.name}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {w.completed}/{w.assigned} done
                  </span>
                </div>
                <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                  <div
                    className="bg-emerald-500 h-full"
                    style={{ width: `${(w.completed / maxWorkload) * 100}%` }}
                    title={`Completed: ${w.completed}`}
                  />
                  <div
                    className="bg-indigo-500 h-full"
                    style={{ width: `${((w.assigned - w.completed) / maxWorkload) * 100}%` }}
                    title={`Active: ${w.assigned - w.completed}`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sprint Burndown / Velocity */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold mb-1">Sprint Progress & Velocity</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Completion rate & remaining tasks across sprints</p>
        {sprintProgress.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No sprint metrics yet.</p>
        ) : (
          <div className="space-y-3">
            {sprintProgress.map((sp) => (
              <div key={sp._id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-semibold">
                    {sp.sprintId}: {sp.name} ({sp.state})
                  </span>
                  <span className="font-medium text-indigo-600 dark:text-indigo-400">
                    {sp.completionPct}% ({sp.completedTasks}/{sp.totalTasks})
                  </span>
                </div>
                <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all"
                    style={{ width: `${sp.completionPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Time Tracking Chart */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold mb-1">Time Tracking (Estimated vs Logged)</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Hours estimated compared with logged hours</p>
        {workloadChart.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No time logs yet.</p>
        ) : (
          <div className="space-y-3">
            {workloadChart.slice(0, 6).map((w) => (
              <div key={w.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{w.name}</span>
                  <span className="text-slate-500">
                    {w.loggedHours}h logged / {w.estimatedHours}h est
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-500"
                      style={{ width: `${((w.estimatedHours || 0) / maxHours) * 100}%` }}
                    />
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${((w.loggedHours || 0) / maxHours) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Defect Trend Chart */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold mb-1">Defect Trend & Resolution</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Distribution across Open, Retest, Reopened, and Closed</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-center">
            <p className="text-xl font-bold text-rose-600 dark:text-rose-400">{defectTrend.open || 0}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">Open/Dev</p>
          </div>
          <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-center">
            <p className="text-xl font-bold text-purple-600 dark:text-purple-400">{defectTrend.fixedOrRetest || 0}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">Retest Queue</p>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-center">
            <p className="text-xl font-bold text-amber-600 dark:text-amber-400">{defectTrend.reopened || 0}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">Reopened</p>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-center">
            <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{defectTrend.closed || 0}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">Closed</p>
          </div>
        </div>
        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
          <div className="bg-rose-500" style={{ width: `${((defectTrend.open || 0) / defectTotal) * 100}%` }} />
          <div className="bg-purple-500" style={{ width: `${((defectTrend.fixedOrRetest || 0) / defectTotal) * 100}%` }} />
          <div className="bg-amber-500" style={{ width: `${((defectTrend.reopened || 0) / defectTotal) * 100}%` }} />
          <div className="bg-emerald-500" style={{ width: `${((defectTrend.closed || 0) / defectTotal) * 100}%` }} />
        </div>
      </div>
    </div>
  );
};
