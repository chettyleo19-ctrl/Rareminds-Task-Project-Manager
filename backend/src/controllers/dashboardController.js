const Task = require('../models/Task');
const Sprint = require('../models/Sprint');
const Requirement = require('../models/Requirement');
const TestCase = require('../models/TestCase');
const TestRun = require('../models/TestRun');
const Bug = require('../models/Bug');
const ReleaseSignOff = require('../models/ReleaseSignOff');
const ActivityLog = require('../models/ActivityLog');
const { ROLES, UNRESOLVED_BUG_STATUSES } = require('../config/constants');
const { asyncHandler } = require('../middleware/errorHandler');

const getDashboardSummary = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();

  const myAssignedTasks = await Task.find({ assignee: userId })
    .populate('assignee', 'name email role avatarColor')
    .populate('createdBy', 'name email role')
    .populate('sprint', 'sprintId name state')
    .populate('project', 'projectCode name')
    .sort({ updatedAt: -1 });

  // Standard User receives focused MVP dashboard
  if (req.user.role === ROLES.USER) {
    const recentActivities = await ActivityLog.find({
      task: { $in: myAssignedTasks.map((t) => t._id) },
    })
      .sort({ createdAt: -1 })
      .limit(15);

    return res.json({
      role: req.user.role,
      myAssignedTasks,
      stats: {
        assignedTotal: myAssignedTasks.length,
        pending: myAssignedTasks.filter((t) => ['Pending', 'To Do', 'Backlog'].includes(t.status)).length,
        inProgress: myAssignedTasks.filter((t) => ['In Progress', 'Code Review', 'Ready for QA', 'Rework'].includes(t.status)).length,
        completed: myAssignedTasks.filter((t) => ['Completed', 'Done'].includes(t.status)).length,
      },
      recentActivities,
    });
  }

  const [
    allTasks,
    createdByMeTasks,
    activeSprints,
    requirements,
    testCases,
    testRuns,
    bugs,
    signOffs,
    recentActivities,
  ] = await Promise.all([
    Task.find()
      .populate('assignee', 'name email role avatarColor')
      .populate('createdBy', 'name email role')
      .populate('sprint', 'sprintId name state startDate endDate')
      .populate('project', 'projectCode name')
      .sort({ updatedAt: -1 }),
    Task.find({ createdBy: userId })
      .populate('assignee', 'name email role avatarColor')
      .populate('sprint', 'sprintId name')
      .sort({ updatedAt: -1 }),
    Sprint.find({ state: 'Active' }).populate('project', 'projectCode name'),
    Requirement.find(),
    TestCase.find(),
    TestRun.find().sort({ executedAt: -1, createdAt: -1 }),
    Bug.find()
      .populate('assignedDeveloper', 'name email role')
      .populate('task', 'taskCode title')
      .sort({ createdAt: -1 }),
    ReleaseSignOff.find().populate('task', 'taskCode title').sort({ signedOffAt: -1 }).limit(10),
    ActivityLog.find().sort({ createdAt: -1 }).limit(20),
  ]);

  const unassignedTasks = allTasks.filter((t) => !t.assignee);
  const overdueTasks = allTasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < now && !['Completed', 'Done'].includes(t.status)
  );
  const openBlockers = allTasks.flatMap((t) =>
    (t.blockers || [])
      .filter((b) => b.status === 'Open')
      .map((b) => ({ taskCode: t.taskCode, taskId: t._id, taskTitle: t.title, blocker: b }))
  );

  // Workload chart data
  const workloadMap = {};
  allTasks.forEach((t) => {
    const key = t.assignee ? t.assignee._id.toString() : 'unassigned';
    const label = t.assignee ? t.assignee.name : 'Unassigned';
    if (!workloadMap[key]) {
      workloadMap[key] = {
        name: label,
        assigned: 0,
        completed: 0,
        estimatedHours: 0,
        loggedHours: 0,
      };
    }
    workloadMap[key].assigned += 1;
    if (['Completed', 'Done'].includes(t.status)) workloadMap[key].completed += 1;
    workloadMap[key].estimatedHours += t.estimatedHours || 0;
    workloadMap[key].loggedHours += t.loggedHours || 0;
  });

  // Sprint progress & burndown/velocity
  const allSprints = await Sprint.find().sort({ startDate: 1 }).limit(6);
  const sprintProgress = allSprints.map((s) => {
    const sTasks = allTasks.filter((t) => t.sprint && t.sprint._id.toString() === s._id.toString());
    const completed = sTasks.filter((t) => ['Completed', 'Done'].includes(t.status)).length;
    const totalEst = sTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
    const completedEst = sTasks
      .filter((t) => ['Completed', 'Done'].includes(t.status))
      .reduce((sum, t) => sum + (t.estimatedHours || 0), 0);

    return {
      _id: s._id,
      sprintId: s.sprintId,
      name: s.name,
      state: s.state,
      totalTasks: sTasks.length,
      completedTasks: completed,
      remainingTasks: sTasks.length - completed,
      totalEstimatedHours: totalEst,
      completedHours: completedEst,
      completionPct: sTasks.length > 0 ? Math.round((completed / sTasks.length) * 100) : 0,
    };
  });

  // Developer-specific queues
  const mySprintTasks = myAssignedTasks.filter((t) => t.sprint && t.sprint.state === 'Active');
  const codeReviewTasks = allTasks.filter((t) => t.status === 'Code Review');
  const readyForQaHandoffs = allTasks.filter((t) => t.status === 'Ready for QA');
  const defectsPendingFixes = bugs.filter(
    (b) =>
      UNRESOLVED_BUG_STATUSES.includes(b.status) &&
      (!b.assignedDeveloper || b.assignedDeveloper._id.toString() === userId.toString() || req.user.role !== ROLES.DEVELOPER)
  );

  // QA-specific metrics
  const coveredReqIds = new Set(testCases.map((tc) => tc.requirement.toString()));
  const latestRunCounts = { Pass: 0, Fail: 0, Blocked: 0, 'Not Run': 0 };
  testCases.forEach((tc) => {
    const latest = testRuns.find((r) => r.testCase.toString() === tc._id.toString());
    const st = latest ? latest.status : 'Not Run';
    latestRunCounts[st] = (latestRunCounts[st] || 0) + 1;
  });

  const retestQueue = bugs.filter((b) => ['Fixed', 'Ready for Retest'].includes(b.status));
  const pendingSignOffs = allTasks.filter((t) => t.qaRequired && !t.qaSignedOff);

  // Defect trend by status/severity
  const defectTrend = {
    open: bugs.filter((b) => ['Open', 'Assigned', 'In Progress'].includes(b.status)).length,
    fixedOrRetest: bugs.filter((b) => ['Fixed', 'Ready for Retest'].includes(b.status)).length,
    reopened: bugs.filter((b) => b.status === 'Reopened').length,
    closed: bugs.filter((b) => b.status === 'Closed').length,
  };

  return res.json({
    role: req.user.role,
    myAssignedTasks,
    createdByMeTasks,
    stats: {
      totalTasks: allTasks.length,
      assignedTotal: myAssignedTasks.length,
      createdByMeTotal: createdByMeTasks.length,
      unassignedCount: unassignedTasks.length,
      overdueCount: overdueTasks.length,
      openBlockersCount: openBlockers.length,
      activeSprintsCount: activeSprints.length,
      readyForQaCount: readyForQaHandoffs.length,
      openBugsCount: bugs.filter((b) => UNRESOLVED_BUG_STATUSES.includes(b.status)).length,
      completedCount: allTasks.filter((t) => ['Completed', 'Done'].includes(t.status)).length,
    },
    managerView: {
      activeSprints,
      unassignedTasks,
      overdueTasks,
      openBlockers,
      sprintProgress,
    },
    developerView: {
      mySprintTasks,
      codeReviewTasks,
      readyForQaHandoffs,
      defectsPendingFixes,
    },
    qaView: {
      requirementCoverage: {
        totalRequirements: requirements.length,
        coveredRequirements: coveredReqIds.size,
        missingCoverage: requirements.length - coveredReqIds.size,
      },
      readyForQaQueue: readyForQaHandoffs,
      testExecutionSummary: latestRunCounts,
      retestQueue,
      pendingSignOffs,
      recentSignOffs: signOffs,
    },
    charts: {
      workloadChart: Object.values(workloadMap),
      sprintProgress,
      defectTrend,
    },
    recentActivities,
  });
});

module.exports = { getDashboardSummary };
