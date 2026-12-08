import React from 'react';

const STATUS_STYLES = {
  Pending: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Backlog: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  'To Do': 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  'In Progress': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
  'Code Review': 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
  'Ready for QA': 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Rework: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Done: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  // Test runs & QA
  'Not Run': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Pass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Fail: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  Blocked: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
  // Bugs
  Open: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  Assigned: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Fixed: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  'Ready for Retest': 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
  Closed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Reopened: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  // Sprints & Requirements
  Planned: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Approved: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  'In Development': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
  'In QA': 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  // Priorities / Severities
  Low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  Minor: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  Medium: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  Major: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  High: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
  Critical: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  Blocker: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
};

export const StatusBadge = ({ value }) => {
  const cls =
    STATUS_STYLES[value] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {value}
    </span>
  );
};
