const Sprint = require('../models/Sprint');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const Counter = require('../models/Counter');
const { MANAGER_ROLES, UNRESOLVED_BUG_STATUSES } = require('../config/constants');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logActivity, emitRealtimeEvent } = require('../services/activityService');

const listSprints = asyncHandler(async (req, res) => {
  const { project, state } = req.query;
  const filter = {};
  if (project) filter.project = project;
  if (state) filter.state = state;

  const sprints = await Sprint.find(filter)
    .populate('project', 'projectCode name')
    .populate('createdBy', 'name email')
    .sort({ startDate: -1 });

  // Attach task counts per sprint
  const sprintIds = sprints.map((s) => s._id);
  const tasks = await Task.find({ sprint: { $in: sprintIds } }).select('sprint status estimatedHours loggedHours');

  const enriched = sprints.map((s) => {
    const sTasks = tasks.filter((t) => t.sprint.toString() === s._id.toString());
    const doneCount = sTasks.filter((t) => ['Completed', 'Done'].includes(t.status)).length;
    return {
      ...s.toObject(),
      taskStats: {
        total: sTasks.length,
        completed: doneCount,
        remaining: sTasks.length - doneCount,
        estimatedHours: sTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0),
        loggedHours: sTasks.reduce((sum, t) => sum + (t.loggedHours || 0), 0),
      },
    };
  });

  res.json({ sprints: enriched });
});

const createSprint = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can create sprints.', 403);
  }
  const { sprintId, project, name, goal, startDate, endDate, state } = req.body;
  const seq = await Counter.getNextSequence('sprintId');
  const code = sprintId && sprintId.trim() ? sprintId.trim().toUpperCase() : `SPRINT-${seq}`;

  const sprint = await Sprint.create({
    sprintId: code,
    project: project || undefined,
    name,
    goal: goal || '',
    startDate,
    endDate,
    state: state || 'Planned',
    createdBy: req.user._id,
  });

  await logActivity({
    actor: req.user,
    action: 'SPRINT_CREATED',
    entityType: 'Sprint',
    entityId: sprint._id,
    entityCode: sprint.sprintId,
    summary: `${req.user.name} created ${sprint.sprintId}: "${sprint.name}"`,
  });

  const populated = await Sprint.findById(sprint._id).populate('project', 'projectCode name');
  emitRealtimeEvent('sprint:created', populated);
  res.status(201).json({ message: 'Sprint created', sprint: populated });
});

const updateSprint = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can update sprints.', 403);
  }
  const sprint = await Sprint.findById(req.params.id);
  if (!sprint) throw new AppError('Sprint not found.', 404);

  ['name', 'goal', 'startDate', 'endDate', 'state', 'project'].forEach((f) => {
    if (req.body[f] !== undefined) sprint[f] = req.body[f];
  });
  await sprint.save();

  await logActivity({
    actor: req.user,
    action: 'SPRINT_UPDATED',
    entityType: 'Sprint',
    entityId: sprint._id,
    entityCode: sprint.sprintId,
    summary: `${req.user.name} updated ${sprint.sprintId} (${sprint.state})`,
  });

  const populated = await Sprint.findById(sprint._id).populate('project', 'projectCode name');
  res.json({ message: 'Sprint updated', sprint: populated });
});

const getSprintSummary = asyncHandler(async (req, res) => {
  const sprint = await Sprint.findById(req.params.id).populate('project', 'projectCode name');
  if (!sprint) throw new AppError('Sprint not found.', 404);

  const [tasks, bugs] = await Promise.all([
    Task.find({ sprint: sprint._id })
      .populate('assignee', 'name email role avatarColor')
      .populate('requirement', 'requirementId title'),
    Bug.find({ sprint: sprint._id }).populate('assignedDeveloper', 'name email'),
  ]);

  // Assignee workload breakdown
  const workloadMap = {};
  tasks.forEach((t) => {
    const key = t.assignee ? t.assignee._id.toString() : 'unassigned';
    if (!workloadMap[key]) {
      workloadMap[key] = {
        assignee: t.assignee || { _id: 'unassigned', name: 'Unassigned', role: '' },
        totalTasks: 0,
        completedTasks: 0,
        estimatedHours: 0,
        loggedHours: 0,
      };
    }
    workloadMap[key].totalTasks += 1;
    if (['Completed', 'Done'].includes(t.status)) workloadMap[key].completedTasks += 1;
    workloadMap[key].estimatedHours += t.estimatedHours || 0;
    workloadMap[key].loggedHours += t.loggedHours || 0;
  });

  const unfinishedItems = tasks.filter((t) => !['Completed', 'Done'].includes(t.status));
  const pendingQaItems = tasks.filter(
    (t) => t.status === 'Ready for QA' || (t.qaRequired && !t.qaSignedOff && !['Completed', 'Done'].includes(t.status))
  );
  const reopenedDefects = bugs.filter((b) => b.status === 'Reopened');
  const unresolvedDefects = bugs.filter((b) => UNRESOLVED_BUG_STATUSES.includes(b.status));

  res.json({
    sprint,
    tasks,
    workload: Object.values(workloadMap),
    readiness: {
      canCloseCleanly: unfinishedItems.length === 0 && unresolvedDefects.length === 0,
      unfinishedCount: unfinishedItems.length,
      pendingQaCount: pendingQaItems.length,
      reopenedDefectsCount: reopenedDefects.length,
      unresolvedDefectsCount: unresolvedDefects.length,
      unfinishedItems,
      pendingQaItems,
      reopenedDefects,
    },
  });
});

const assignTasksToSprint = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can allocate tasks to sprints.', 403);
  }
  const sprint = await Sprint.findById(req.params.id);
  if (!sprint) throw new AppError('Sprint not found.', 404);

  const { taskIds = [] } = req.body;
  await Task.updateMany(
    { _id: { $in: taskIds } },
    {
      $set: {
        sprint: sprint._id,
        ...(sprint.project ? { project: sprint.project } : {}),
        workflowType: 'development',
      },
    }
  );

  await logActivity({
    actor: req.user,
    action: 'SPRINT_TASKS_ALLOCATED',
    entityType: 'Sprint',
    entityId: sprint._id,
    entityCode: sprint.sprintId,
    summary: `${req.user.name} moved ${taskIds.length} task(s) into ${sprint.sprintId}`,
  });

  emitRealtimeEvent('sprint:updated', { sprintId: sprint._id });
  res.json({ message: `${taskIds.length} task(s) assigned to ${sprint.sprintId}` });
});

const closeSprint = asyncHandler(async (req, res) => {
  if (!MANAGER_ROLES.includes(req.user.role)) {
    throw new AppError('Forbidden: Only Managers can close sprints.', 403);
  }
  const sprint = await Sprint.findById(req.params.id);
  if (!sprint) throw new AppError('Sprint not found.', 404);

  const { carryForwardToSprintId } = req.body;
  const unfinishedTasks = await Task.find({
    sprint: sprint._id,
    status: { $nin: ['Completed', 'Done'] },
  });

  if (unfinishedTasks.length > 0) {
    if (carryForwardToSprintId) {
      await Task.updateMany(
        { _id: { $in: unfinishedTasks.map((t) => t._id) } },
        { $set: { sprint: carryForwardToSprintId } }
      );
    } else {
      // Move unfinished items back to Backlog
      await Task.updateMany(
        { _id: { $in: unfinishedTasks.map((t) => t._id) } },
        { $set: { sprint: null, status: 'Backlog' } }
      );
    }
  }

  sprint.state = 'Closed';
  sprint.closedAt = new Date();
  await sprint.save();

  await logActivity({
    actor: req.user,
    action: 'SPRINT_CLOSED',
    entityType: 'Sprint',
    entityId: sprint._id,
    entityCode: sprint.sprintId,
    summary: `${req.user.name} closed ${sprint.sprintId} (${unfinishedTasks.length} unfinished items carried forward)`,
  });

  emitRealtimeEvent('sprint:updated', { sprintId: sprint._id });
  res.json({
    message: `Sprint ${sprint.sprintId} closed. ${unfinishedTasks.length} unfinished item(s) handled.`,
    carriedForwardCount: unfinishedTasks.length,
    sprint,
  });
});

module.exports = {
  listSprints,
  createSprint,
  updateSprint,
  getSprintSummary,
  assignTasksToSprint,
  closeSprint,
};
