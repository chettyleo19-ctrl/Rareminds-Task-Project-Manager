import React, { useEffect, useState } from 'react';
import { Plus, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState, ErrorAlert } from '../components/StateViews';

export const ProjectsPage = () => {
  const { user } = useAuthStore();
  const isManager = ['Manager', 'Project Manager'].includes(user?.role);

  const [projects, setProjects] = useState([]);
  const [traceability, setTraceability] = useState([]);
  const [summary, setSummary] = useState({});
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');

  const [reqForm, setReqForm] = useState({
    project: '',
    title: '',
    description: '',
    acceptanceCriteria: '',
    priority: 'High',
    status: 'Draft',
    owner: '',
  });

  const loadAll = async () => {
    try {
      setError('');
      const [pRes, tRes, uRes] = await Promise.all([
        api.get('/projects'),
        api.get('/requirements/traceability'),
        api.get('/auth/users'),
      ]);
      const pList = pRes.data.projects || [];
      setProjects(pList);
      setTraceability(tRes.data.matrix || []);
      setSummary(tRes.data.summary || {});
      setUsers(uRes.data.users || []);
      if (pList.length > 0 && !reqForm.project) {
        setReqForm((prev) => ({ ...prev, project: pList[0]._id }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load projects & requirements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!projName.trim()) return;
    try {
      await api.post('/projects', { name: projName, description: projDesc });
      setProjName('');
      setProjDesc('');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create project.');
    }
  };

  const handleCreateRequirement = async (e) => {
    e.preventDefault();
    try {
      await api.post('/requirements', reqForm);
      setReqForm((prev) => ({ ...prev, title: '', description: '', acceptanceCriteria: '' }));
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create requirement.');
    }
  };

  const handleRequirementStatus = async (id, status) => {
    try {
      await api.put(`/requirements/${id}`, { status });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update requirement status.');
    }
  };

  if (loading) return <LoadingState label="Loading projects & traceability..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Projects, Requirements & Traceability</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage projects, user stories, acceptance criteria, and end-to-end requirement coverage.
        </p>
      </div>

      <ErrorAlert message={error} />

      {/* Coverage KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-4">
          <p className="text-xs text-slate-500">Projects</p>
          <p className="text-xl font-bold">{projects.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500">Total Requirements</p>
          <p className="text-xl font-bold">{summary.totalRequirements || 0}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500">With QA Test Cases</p>
          <p className="text-xl font-bold text-emerald-600">{summary.requirementsWithTests || 0}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-500">Missing Coverage</p>
          <p className="text-xl font-bold text-amber-600">{summary.missingCoverageCount || 0}</p>
        </div>
      </div>

      {isManager && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateProject} className="card p-5 space-y-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-600" /> Create Project
            </h2>
            <input
              type="text"
              placeholder="Project Name"
              className="input-field"
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Description"
              className="input-field"
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              Create Project
            </button>
          </form>

          <form onSubmit={handleCreateRequirement} className="card p-5 space-y-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-600" /> Create Requirement / User Story
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <select
                className="input-field"
                value={reqForm.project}
                onChange={(e) => setReqForm({ ...reqForm, project: e.target.value })}
                required
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.projectCode}: {p.name}
                  </option>
                ))}
              </select>
              <select
                className="input-field"
                value={reqForm.priority}
                onChange={(e) => setReqForm({ ...reqForm, priority: e.target.value })}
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
              placeholder="Requirement Title (e.g. User Login & JWT Auth)"
              className="input-field"
              value={reqForm.title}
              onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
              required
            />
            <textarea
              rows={2}
              placeholder="Description"
              className="input-field"
              value={reqForm.description}
              onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Acceptance Criteria"
                className="input-field"
                value={reqForm.acceptanceCriteria}
                onChange={(e) => setReqForm({ ...reqForm, acceptanceCriteria: e.target.value })}
              />
              <select
                className="input-field"
                value={reqForm.owner}
                onChange={(e) => setReqForm({ ...reqForm, owner: e.target.value })}
              >
                <option value="">Owner (Default: Me)</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn-primary">
              Add Requirement
            </button>
          </form>
        </div>
      )}

      {/* Traceability Matrix */}
      <div className="card p-5 space-y-4">
        <h2 className="text-base font-semibold">Requirement Traceability Matrix</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-3">Req ID</th>
                <th className="py-2 pr-3">Title & Criteria</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Linked Tasks</th>
                <th className="py-2 pr-3">QA Test Cases</th>
                <th className="py-2 pr-3">QA Status</th>
                <th className="py-2">Coverage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {traceability.map((row) => {
                const r = row.requirement;
                return (
                  <tr key={r._id}>
                    <td className="py-3 pr-3 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {r.requirementId}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium">{r.title}</p>
                      {r.acceptanceCriteria && (
                        <p className="text-xs text-slate-500 mt-0.5">AC: {r.acceptanceCriteria}</p>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      {isManager ? (
                        <select
                          value={r.status}
                          onChange={(e) => handleRequirementStatus(r._id, e.target.value)}
                          className="input-field py-1 text-xs max-w-[140px]"
                        >
                          {['Draft', 'Approved', 'In Development', 'In QA', 'Completed'].map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge value={r.status} />
                      )}
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      {row.tasks.length === 0 ? (
                        <span className="text-amber-600">None</span>
                      ) : (
                        row.tasks.map((t) => `${t.taskCode} (${t.status})`).join(', ')
                      )}
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      {row.testCases.length === 0 ? (
                        <span className="text-rose-600">No Test Cases</span>
                      ) : (
                        row.testCases.map((tc) => tc.testCaseId).join(', ')
                      )}
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      P:{row.qaSummary.Pass} F:{row.qaSummary.Fail} B:{row.qaSummary.Blocked} NR:{row.qaSummary['Not Run']}
                    </td>
                    <td className="py-3 text-xs">
                      {row.missingTaskCoverage || row.missingTestCoverage ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" /> Missing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Covered
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
