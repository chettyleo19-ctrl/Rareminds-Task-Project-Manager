import React, { useEffect, useState } from 'react';
import { FlaskConical, Play, Bug as BugIcon, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, ErrorAlert } from '../components/StateViews';

export const QaWorkspacePage = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const canQA = ['QA Tester', 'Manager', 'Project Manager'].includes(user?.role);

  const [queue, setQueue] = useState([]);
  const [uncoveredReqs, setUncoveredReqs] = useState([]);
  const [testCases, setTestCases] = useState([]);
  const [testRuns, setTestRuns] = useState([]);
  const [metrics, setMetrics] = useState({ requirementMetrics: [], sprintMetrics: [] });
  const [requirements, setRequirements] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Create Test Case Form
  const [tcForm, setTcForm] = useState({
    requirement: '',
    title: '',
    preconditions: '',
    steps: '',
    testData: '',
    expectedResult: '',
    priority: 'High',
    isRegression: false,
  });

  // Execute Test Run Form
  const [runForm, setRunForm] = useState({
    testCase: '',
    task: '',
    buildVersion: 'v1.0.0',
    environment: 'QA',
    status: 'Pass',
    actualResult: '',
    evidence: '',
  });

  const loadAll = async () => {
    try {
      setError('');
      const [qRes, tcRes, trRes, mRes, rRes, tRes] = await Promise.all([
        api.get('/qa/queue'),
        api.get('/qa/test-cases'),
        api.get('/qa/test-runs'),
        api.get('/qa/metrics'),
        api.get('/requirements'),
        api.get('/tasks', { params: { limit: 100 } }),
      ]);
      setQueue(qRes.data.queueItems || []);
      setUncoveredReqs(qRes.data.requirementsWithoutTests || []);
      const tcList = tcRes.data.testCases || [];
      setTestCases(tcList);
      setTestRuns(trRes.data.testRuns || []);
      setMetrics(mRes.data);
      const reqList = rRes.data.requirements || [];
      setRequirements(reqList);
      setTasks(tRes.data.tasks || []);

      if (reqList.length > 0 && !tcForm.requirement) {
        setTcForm((p) => ({ ...p, requirement: reqList[0]._id }));
      }
      if (tcList.length > 0 && !runForm.testCase) {
        setRunForm((p) => ({ ...p, testCase: tcList[0]._id }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load QA workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateTestCase = async (e) => {
    e.preventDefault();
    try {
      setError('');
      await api.post('/qa/test-cases', {
        ...tcForm,
        scenario: tcForm.title,
      });
      setSuccessMsg('Test case created.');
      setTcForm((p) => ({ ...p, title: '', preconditions: '', steps: '', testData: '', expectedResult: '' }));
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create test case.');
    }
  };

  const handleExecuteRun = async (e) => {
    e.preventDefault();
    try {
      setError('');
      await api.post('/qa/test-runs', runForm);
      setSuccessMsg('Test run execution recorded.');
      setRunForm((p) => ({ ...p, actualResult: '', evidence: '' }));
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record test run.');
    }
  };

  if (loading) return <LoadingState label="Loading QA workspace..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FlaskConical className="w-6 h-6 text-indigo-600" /> QA Test Cases & Execution
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Design test cases linked to requirements, execute historical test runs, and monitor requirement/sprint QA counts.
        </p>
      </div>

      <ErrorAlert message={error} />
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs">
          {successMsg}
        </div>
      )}

      {/* Uncovered Requirements Alert */}
      {uncoveredReqs.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
          <strong>Missing Test Coverage:</strong>{' '}
          {uncoveredReqs.map((r) => `${r.requirementId} (${r.title})`).join(', ')}
        </div>
      )}

      {canQA && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Test Case */}
          <form onSubmit={handleCreateTestCase} className="card p-5 space-y-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-600" /> Create Test Case
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <select
                className="input-field text-xs"
                value={tcForm.requirement}
                onChange={(e) => setTcForm({ ...tcForm, requirement: e.target.value })}
                required
              >
                <option value="">Select Requirement</option>
                {requirements.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.requirementId}: {r.title}
                  </option>
                ))}
              </select>
              <select
                className="input-field text-xs"
                value={tcForm.priority}
                onChange={(e) => setTcForm({ ...tcForm, priority: e.target.value })}
              >
                {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Test Scenario / Title"
              className="input-field text-xs"
              value={tcForm.title}
              onChange={(e) => setTcForm({ ...tcForm, title: e.target.value })}
              required
            />
            <input
              type="text"
              placeholder="Preconditions & Test Data"
              className="input-field text-xs"
              value={tcForm.preconditions}
              onChange={(e) => setTcForm({ ...tcForm, preconditions: e.target.value })}
            />
            <textarea
              rows={2}
              placeholder="Steps (one per line)"
              className="input-field text-xs"
              value={tcForm.steps}
              onChange={(e) => setTcForm({ ...tcForm, steps: e.target.value })}
            />
            <input
              type="text"
              placeholder="Expected Result *"
              className="input-field text-xs"
              value={tcForm.expectedResult}
              onChange={(e) => setTcForm({ ...tcForm, expectedResult: e.target.value })}
              required
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={tcForm.isRegression}
                onChange={(e) => setTcForm({ ...tcForm, isRegression: e.target.checked })}
              />
              Include in Regression Suite
            </label>
            <button type="submit" className="btn-primary text-xs">
              Save Test Case
            </button>
          </form>

          {/* Record Test Execution */}
          <form onSubmit={handleExecuteRun} className="card p-5 space-y-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Play className="w-4 h-4 text-emerald-600" /> Record Test Execution Run
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <select
                className="input-field text-xs"
                value={runForm.testCase}
                onChange={(e) => setRunForm({ ...runForm, testCase: e.target.value })}
                required
              >
                <option value="">Select Test Case</option>
                {testCases.map((tc) => (
                  <option key={tc._id} value={tc._id}>
                    {tc.testCaseId}: {tc.title}
                  </option>
                ))}
              </select>
              <select
                className="input-field text-xs"
                value={runForm.task}
                onChange={(e) => setRunForm({ ...runForm, task: e.target.value })}
              >
                <option value="">Link Task (Optional)</option>
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.taskCode}: {t.title} ({t.status})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Build (e.g. v1.0.2)"
                className="input-field text-xs"
                value={runForm.buildVersion}
                onChange={(e) => setRunForm({ ...runForm, buildVersion: e.target.value })}
              />
              <select
                className="input-field text-xs"
                value={runForm.environment}
                onChange={(e) => setRunForm({ ...runForm, environment: e.target.value })}
              >
                {['Dev', 'QA', 'Staging', 'Production'].map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
              <select
                className="input-field text-xs"
                value={runForm.status}
                onChange={(e) => setRunForm({ ...runForm, status: e.target.value })}
              >
                {['Pass', 'Fail', 'Blocked', 'Not Run'].map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Actual Result"
              className="input-field text-xs"
              value={runForm.actualResult}
              onChange={(e) => setRunForm({ ...runForm, actualResult: e.target.value })}
            />
            <input
              type="text"
              placeholder="Evidence (screenshot link / log snippet)"
              className="input-field text-xs"
              value={runForm.evidence}
              onChange={(e) => setRunForm({ ...runForm, evidence: e.target.value })}
            />
            <button type="submit" className="btn-primary text-xs">
              Record Test Run
            </button>
          </form>
        </div>
      )}

      {/* QA Work Queue */}
      <div className="card p-5 space-y-3">
        <h2 className="text-base font-semibold">QA Work Queue (Ready for QA & QA-Required Tasks)</h2>
        {queue.length === 0 ? (
          <p className="text-xs text-slate-400">No tasks in QA queue.</p>
        ) : (
          <div className="space-y-3">
            {queue.map((item) => (
              <div key={item.task._id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold">
                    <span className="font-mono text-indigo-600 mr-2">{item.task.taskCode}</span>
                    {item.task.title}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <StatusBadge value={item.task.status} />
                    <span>Pass: {item.counts.pass}</span>
                    <span>Fail: {item.counts.fail}</span>
                    <span>Not Run: {item.counts.notRun}</span>
                    <span>Bugs: {item.openBugsCount}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Requirement-wise & Sprint-wise QA Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5 space-y-3">
          <h2 className="text-base font-semibold">Requirement-wise QA Results</h2>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2">Requirement</th>
                <th className="py-2">Cases</th>
                <th className="py-2">Pass</th>
                <th className="py-2">Fail</th>
                <th className="py-2">Blocked</th>
                <th className="py-2">Pending</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(metrics.requirementMetrics || []).map((rm) => (
                <tr key={rm.requirement._id}>
                  <td className="py-2 font-medium">{rm.requirement.requirementId}</td>
                  <td className="py-2">{rm.totalCases}</td>
                  <td className="py-2 text-emerald-600 font-semibold">{rm.Pass}</td>
                  <td className="py-2 text-rose-600 font-semibold">{rm.Fail}</td>
                  <td className="py-2 text-amber-600">{rm.Blocked}</td>
                  <td className="py-2">{rm['Not Run']}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="text-base font-semibold">Historical Test Runs ({testRuns.length})</h2>
          <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
            {testRuns.map((run) => (
              <div key={run._id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {run.runCode} • {run.testCase?.testCaseId} ({run.environment} {run.buildVersion})
                  </p>
                  <p className="text-slate-500">
                    {run.actualResult || 'No notes'} • Tester: {run.tester?.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value={run.status} />
                  {run.status === 'Fail' && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('/bugs', {
                          state: {
                            prefill: {
                              title: `Failed ${run.testCase?.testCaseId}: ${run.testCase?.title || ''}`,
                              actualResult: run.actualResult || 'Test case failed',
                              expectedResult: run.testCase?.expectedResult || 'Expected pass',
                              task: run.task?._id || '',
                              requirement: run.requirement?._id || '',
                              testCase: run.testCase?._id || '',
                              testRun: run._id,
                              environment: run.environment,
                              evidence: run.evidence,
                            },
                          },
                        })
                      }
                      className="text-rose-600 hover:underline inline-flex items-center gap-1 font-semibold"
                    >
                      <BugIcon className="w-3.5 h-3.5" /> Report Bug
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
