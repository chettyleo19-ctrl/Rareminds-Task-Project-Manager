const Project = require('../models/Project');
const Requirement = require('../models/Requirement');
const Task = require('../models/Task');
const TestCase = require('../models/TestCase');
const TestRun = require('../models/TestRun');
const Bug = require('../models/Bug');
const Counter = require('../models/Counter');
const { MANAGER_ROLES } = require('../config/constants');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logActivity, emitRealtimeEvent } = require('../services/activityService');

const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find()
    .populate('owner', 'name email role')
    .populate('members', 'name email role')
    .sort({ createdAt: -1 });
  res.json({ projects });
});

const createProject = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can create projects.', 403);
  }
  const { name, description, projectCode, members, status } = req.body;
  const seq = await Counter.getNextSequence('projectCode');
  const code = projectCode && projectCode.trim()
    ? projectCode.trim().toUpperCase()
    : `PRJ-${String(seq).padStart(3, '0')}`;

  const project = await Project.create({
    projectCode: code,
    name,
    description: description || '',
    owner: req.user._id,
    members: Array.isArray(members) ? members : [req.user._id],
    status: status || 'Active',
  });

  await logActivity({
    actor: req.user,
    action: 'PROJECT_CREATED',
    entityType: 'Project',
    entityId: project._id,
    entityCode: project.projectCode,
    summary: `${req.user.name} created project ${project.projectCode}: "${project.name}"`,
  });

  const populated = await Project.findById(project._id)
    .populate('owner', 'name email role')
    .populate('members', 'name email role');
  emitRealtimeEvent('project:created', populated);
  res.status(201).json({ message: 'Project created', project: populated });
});

const listRequirements = asyncHandler(async (req, res) => {
  const { project, status, priority } = req.query;
  const filter = {};
  if (project) filter.project = project;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;

  const requirements = await Requirement.find(filter)
    .populate('project', 'projectCode name')
    .populate('owner', 'name email role')
    .populate('createdBy', 'name email role')
    .sort({ createdAt: -1 });

  res.json({ requirements });
});

const createRequirement = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can create requirements.', 403);
  }
  const { requirementId, project, title, description, acceptanceCriteria, priority, owner, status } = req.body;
  const seq = await Counter.getNextSequence('requirementId');
  const code = requirementId && requirementId.trim()
    ? requirementId.trim().toUpperCase()
    : `REQ-${String(seq).padStart(3, '0')}`;

  const requirement = await Requirement.create({
    requirementId: code,
    project,
    title,
    description,
    acceptanceCriteria: acceptanceCriteria || '',
    priority: priority || 'Medium',
    owner: owner || req.user._id,
    status: status || 'Draft',
    createdBy: req.user._id,
  });

  await logActivity({
    actor: req.user,
    action: 'REQUIREMENT_CREATED',
    entityType: 'Requirement',
    entityId: requirement._id,
    entityCode: requirement.requirementId,
    summary: `${req.user.name} created requirement ${requirement.requirementId}: "${requirement.title}"`,
  });

  const populated = await Requirement.findById(requirement._id)
    .populate('project', 'projectCode name')
    .populate('owner', 'name email role');
  emitRealtimeEvent('requirement:created', populated);
  res.status(201).json({ message: 'Requirement created', requirement: populated });
});

const updateRequirement = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can update requirements.', 403);
  }
  const reqDoc = await Requirement.findById(req.params.id);
  if (!reqDoc) throw new AppError('Requirement not found.', 404);

  const fields = ['title', 'description', 'acceptanceCriteria', 'priority', 'owner', 'status', 'project'];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) reqDoc[f] = req.body[f];
  });
  await reqDoc.save();

  await logActivity({
    actor: req.user,
    action: 'REQUIREMENT_UPDATED',
    entityType: 'Requirement',
    entityId: reqDoc._id,
    entityCode: reqDoc.requirementId,
    summary: `${req.user.name} updated requirement ${reqDoc.requirementId} (${reqDoc.status})`,
  });

  const populated = await Requirement.findById(reqDoc._id)
    .populate('project', 'projectCode name')
    .populate('owner', 'name email role');
  res.json({ message: 'Requirement updated', requirement: populated });
});

const getTraceabilityMatrix = asyncHandler(async (req, res) => {
  const { project } = req.query;
  const reqFilter = project ? { project } : {};

  const [requirements, tasks, testCases, testRuns, bugs] = await Promise.all([
    Requirement.find(reqFilter)
      .populate('project', 'projectCode name')
      .populate('owner', 'name email')
      .sort({ requirementId: 1 }),
    Task.find(project ? { project } : {})
      .populate('assignee', 'name role')
      .populate('sprint', 'sprintId name'),
    TestCase.find(project ? { project } : {}).select('testCaseId title requirement linkedTasks priority'),
    TestRun.find(project ? { project } : {}).sort({ executedAt: -1 }),
    Bug.find(project ? { project } : {}).select('bugId title status severity requirement task'),
  ]);

  const matrix = requirements.map((r) => {
    const linkedTasks = tasks.filter((t) => t.requirement && t.requirement.toString() === r._id.toString());
    const linkedTCs = testCases.filter((tc) => tc.requirement && tc.requirement.toString() === r._id.toString());
    const reqRuns = testRuns.filter((tr) => tr.requirement && tr.requirement.toString() === r._id.toString());
    const reqBugs = bugs.filter((b) => b.requirement && b.requirement.toString() === r._id.toString());

    // Latest status per test case
    const latestStatusCounts = { Pass: 0, Fail: 0, Blocked: 0, 'Not Run': 0 };
    linkedTCs.forEach((tc) => {
      const latest = reqRuns.find((run) => run.testCase.toString() === tc._id.toString());
      const st = latest ? latest.status : 'Not Run';
      latestStatusCounts[st] = (latestStatusCounts[st] || 0) + 1;
    });

    return {
      requirement: r,
      tasks: linkedTasks.map((t) => ({
        _id: t._id,
        taskCode: t.taskCode,
        title: t.title,
        status: t.status,
        assignee: t.assignee,
        sprint: t.sprint,
        qaRequired: t.qaRequired,
        qaSignedOff: t.qaSignedOff,
      })),
      testCases: linkedTCs,
      qaSummary: latestStatusCounts,
      bugs: reqBugs,
      missingTaskCoverage: linkedTasks.length === 0,
      missingTestCoverage: linkedTCs.length === 0,
    };
  });

  const missingCoverage = matrix.filter((m) => m.missingTaskCoverage || m.missingTestCoverage);

  res.json({
    matrix,
    summary: {
      totalRequirements: requirements.length,
      requirementsWithTasks: matrix.filter((m) => !m.missingTaskCoverage).length,
      requirementsWithTests: matrix.filter((m) => !m.missingTestCoverage).length,
      missingCoverageCount: missingCoverage.length,
    },
  });
});

module.exports = {
  listProjects,
  createProject,
  listRequirements,
  createRequirement,
  updateRequirement,
  getTraceabilityMatrix,
};
