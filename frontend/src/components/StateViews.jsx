import React from 'react';
import { AlertCircle, Loader2, Inbox } from 'lucide-react';

export const LoadingState = ({ label = 'Loading data...' }) => (
  <div className="flex flex-col items-center justify-center py-12 text-slate-500 dark:text-slate-400">
    <Loader2 className="w-7 h-7 animate-spin text-indigo-600 mb-2" />
    <p className="text-sm">{label}</p>
  </div>
);

export const EmptyState = ({ title = 'No items found', description = 'There is nothing to display here yet.', action }) => (
  <div className="card p-10 flex flex-col items-center justify-center text-center">
    <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3 text-slate-400">
      <Inbox className="w-6 h-6" />
    </div>
    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorAlert = ({ message, onRetry }) => {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 flex items-start justify-between gap-3 text-rose-800 dark:text-rose-200"
    >
      <div className="flex items-start gap-2.5 text-sm">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="text-xs font-semibold underline shrink-0">
          Retry
        </button>
      )}
    </div>
  );
};
