const Bug = require('../models/Bug');
const Task = require('../models/Task');
const TestCase = require('../models/TestCase');
const Counter = require('../models/Counter');
const { MANAGER_ROLES, ROLES } = require('../config/constants');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logActivity, notifyUser, emitRealtimeEvent } = require('../services/activityService');

const populateBug = (query) =>
  query
    .populate('project', 'projectCode name')
    .populate('sprint', 'sprintId name')
    .populate('requirement', 'requirementId title')
    .populate('task', 'taskCode title status')
    .populate('testCase', 'testCaseId title')
    .populate('testRun', 'runCode status environment buildVersion')
    .populate('assignedDeveloper', 'name email role avatarColor')
    .populate('reportedBy', 'name email role')
    .populate('history.changedBy', 'name email role');

const listBugs = asyncHandler(async (req, res) => {
  const { status, severity, priority, assignedDeveloper, project, sprint, task, retestQueue } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (priority) filter.priority = priority;
  if (assignedDeveloper) filter.assignedDeveloper = assignedDeveloper === 'me' ? req.user._id : assignedDeveloper;
  if (project) filter.project = project;
  if (sprint) filter.sprint = sprint;
  if (task) filter.task = task;
  if (retestQueue === 'true') filter.status = { $in: ['Fixed', 'Ready for Retest'] };

  const bugs = await populateBug(Bug.find(filter).sort({ createdAt: -1 }));
  res.json({ bugs });
});

const createBug = asyncHandler(async (req, res) => {
  if (![ROLES.QA_TESTER, ...MANAGER_ROLES, ROLES.DEVELOPER].includes(req.user.role)) {
    throw new AppError('Forbidden: Not authorized to report defects.', 403);
  }

  const {
    bugId,
    title,
    reproductionSteps,
    expectedResult,
    actualResult,
    severity,
    priority,
    environment,
    task,
    requirement,
    project,
    sprint,
    testCase,
    testRun,
    assignedDeveloper,
    evidence,
  } = req.body;

  let taskDoc = null;
  if (task) {
    taskDoc = await Task.findById(task);
    if (!taskDoc) throw new AppError('Linked task not found.', 404);
  }

  let tcDoc = null;
  if (testCase) {
    tcDoc = await TestCase.findById(testCase);
  }

  const seq = await Counter.getNextSequence('bugId');
  const code = bugId && bugId.trim() ? bugId.trim().toUpperCase() : `BUG-${String(seq).padStart(3, '0')}`;

  const resolvedAssignee = assignedDeveloper || taskDoc?.assignee || undefined;
  const initialStatus = resolvedAssignee ? 'Assigned' : 'Open';

  const bug = await Bug.create({
    bugId: code,
    title,
    reproductionSteps,
    expectedResult,
    actualResult,
    severity: severity || 'Major',
    priority: priority || 'High',
    environment: environment || 'QA',
    status: initialStatus,
    project: project || taskDoc?.project || tcDoc?.project,
    sprint: sprint || taskDoc?.sprint,
    requirement: requirement || taskDoc?.requirement || tcDoc?.requirement,
    task: taskDoc?._id,
    testCase: tcDoc?._id,
    testRun: testRun || undefined,
    assignedDeveloper: resolvedAssignee,
    reportedBy: req.user._id,
    evidence: evidence || '',
    history: [
      {
        status: initialStatus,
        changedBy: req.user._id,
        note: 'Bug reported',
      },
    ],
  });

  // If task was Ready for QA or Done, move to Rework and revoke QA signoff
  if (taskDoc && ['Ready for QA', 'Done'].includes(taskDoc.status)) {
    const prevStatus = taskDoc.status;
    taskDoc.status = 'Rework';
    taskDoc.qaSignedOff = false;
    taskDoc.stageHistory.push({
      fromStatus: prevStatus,
      toStatus: 'Rework',
      changedBy: req.user._id,
    });
    await taskDoc.save();
    emitRealtimeEvent('task:updated', taskDoc);
  }

  await logActivity({
    actor: req.user,
    action: 'BUG_CREATED',
    entityType: 'Bug',
    entityId: bug._id,
    entityCode: bug.bugId,
    task: taskDoc?._id,
    summary: `${req.user.name} reported ${bug.bugId} (${bug.severity}): "${bug.title}"`,
  });

  if (resolvedAssignee) {
    await notifyUser({
      recipientId: resolvedAssignee,
      actorId: req.user._id,
      type: 'bug',
      title: `Defect Assigned: ${bug.bugId}`,
      message: `${req.user.name} reported "${bug.title}" and assigned it to you.`,
      link: '/bugs',
    });
  }

  const populated = await populateBug(Bug.findById(bug._id));
  emitRealtimeEvent('bug:created', populated);
  res.status(201).json({ message: 'Bug reported successfully', bug: populated });
});

const updateBugStatus = asyncHandler(async (req, res) => {
  const { status, fixNotes, prLink, assignedDeveloper, note } = req.body;
  const bug = await Bug.findById(req.params.id);
  if (!bug) throw new AppError('Bug not found.', 404);

  const isQA = req.user.role === ROLES.QA_TESTER;
  const isManager = MANAGER_ROLES.includes(req.user.role);
  const isDev = req.user.role === ROLES.DEVELOPER;

  if (!isQA && !isManager && !isDev) {
    throw new AppError('Forbidden: You are not authorized to update bug status.', 403);
  }

  // Only QA Tester or Manager can close or reopen a bug after retesting
  if (['Closed', 'Reopened'].includes(status) && !isQA && !isManager) {
    throw new AppError('Forbidden: Only QA Testers or Managers can close or reopen bugs after retest.', 403);
  }

  const prevStatus = bug.status;
  if (status) bug.status = status;
  if (fixNotes !== undefined) bug.fixNotes = fixNotes;
  if (prLink !== undefined) bug.prLink = prLink;
  if (assignedDeveloper !== undefined) bug.assignedDeveloper = assignedDeveloper || undefined;

  bug.history.push({
    status: bug.status,
    changedBy: req.user._id,
    note: note || fixNotes || `Status changed from ${prevStatus} to ${bug.status}`,
  });

  await bug.save();

  await logActivity({
    actor: req.user,
    action: 'BUG_STATUS_CHANGED',
    entityType: 'Bug',
    entityId: bug._id,
    entityCode: bug.bugId,
    task: bug.task,
    summary: `${req.user.name} moved ${bug.bugId} from "${prevStatus}" to "${bug.status}"`,
    changes: [{ field: 'status', from: prevStatus, to: bug.status }],
  });

  if (bug.status === 'Ready for Retest' && bug.reportedBy) {
    await notifyUser({
      recipientId: bug.reportedBy,
      actorId: req.user._id,
      type: 'retest',
      title: `Ready for Retest: ${bug.bugId}`,
      message: `${req.user.name} fixed ${bug.bugId}. Ready for QA retest.`,
      link: '/bugs',
    });
  }

  const populated = await populateBug(Bug.findById(bug._id));
  emitRealtimeEvent('bug:updated', populated);
  res.json({ message: 'Bug updated successfully', bug: populated });
});

module.exports = {
  listBugs,
  createBug,
  updateBugStatus,
};
