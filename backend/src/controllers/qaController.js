const TestCase = require('../models/TestCase');
const TestRun = require('../models/TestRun');
const Task = require('../models/Task');
const Requirement = require('../models/Requirement');
const Bug = require('../models/Bug');
const ReleaseSignOff = require('../models/ReleaseSignOff');
const Counter = require('../models/Counter');
const { MANAGER_ROLES, ROLES, UNRESOLVED_BUG_STATUSES } = require('../config/constants');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logActivity, notifyUser, emitRealtimeEvent } = require('../services/activityService');
const { validateTaskDoneGate } = require('../services/qaRuleService');

const QA_OR_MANAGER = [ROLES.QA_TESTER, ...MANAGER_ROLES];

const listTestCases = asyncHandler(async (req, res) => {
  const { project, requirement, task, isRegression } = req.query;
  const filter = {};
  if (project) filter.project = project;
  if (requirement) filter.requirement = requirement;
  if (task) filter.linkedTasks = task;
  if (isRegression === 'true') filter.isRegression = true;

  const testCases = await TestCase.find(filter)
    .populate('project', 'projectCode name')
    .populate('requirement', 'requirementId title status')
    .populate('linkedTasks', 'taskCode title status sprint')
    .populate('createdBy', 'name email role')
    .sort({ testCaseId: 1 });

  // Attach latest run for each test case
  const tcIds = testCases.map((tc) => tc._id);
  const runs = await TestRun.find({ testCase: { $in: tcIds } })
    .populate('tester', 'name email')
    .sort({ executedAt: -1, createdAt: -1 });

  const enriched = testCases.map((tc) => {
    const tcRuns = runs.filter((r) => r.testCase.toString() === tc._id.toString());
    return {
      ...tc.toObject(),
      latestRun: tcRuns[0] || null,
      totalRuns: tcRuns.length,
    };
  });

  res.json({ testCases: enriched });
});

const createTestCase = asyncHandler(async (req, res) => {
  if (!QA_OR_MANAGER.includes(req.user.role)) {
    throw new AppError('Forbidden: Only QA Testers or Managers can create test cases.', 403);
  }
  const {
    testCaseId,
    project,
    requirement,
    linkedTasks,
    title,
    scenario,
    preconditions,
    steps,
    testData,
    expectedResult,
    priority,
    isReusable,
    isRegression,
  } = req.body;

  const reqDoc = await Requirement.findById(requirement);
  if (!reqDoc) throw new AppError('Linked requirement not found.', 404);

  const seq = await Counter.getNextSequence('testCaseId');
  const code =
    testCaseId && testCaseId.trim()
      ? testCaseId.trim().toUpperCase()
      : `TC-${String(seq).padStart(3, '0')}`;

  const tc = await TestCase.create({
    testCaseId: code,
    project: project || reqDoc.project,
    requirement: reqDoc._id,
    linkedTasks: Array.isArray(linkedTasks) ? linkedTasks : [],
    title: title || scenario,
    scenario: scenario || title,
    preconditions: preconditions || '',
    steps: Array.isArray(steps)
      ? steps
      : String(steps || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
    testData: testData || '',
    expectedResult,
    priority: priority || 'Medium',
    isReusable: isReusable !== undefined ? Boolean(isReusable) : true,
    isRegression: Boolean(isRegression),
    createdBy: req.user._id,
  });

  await logActivity({
    actor: req.user,
    action: 'TESTCASE_CREATED',
    entityType: 'TestCase',
    entityId: tc._id,
    entityCode: tc.testCaseId,
    summary: `${req.user.name} created test case ${tc.testCaseId} for ${reqDoc.requirementId}`,
  });

  const populated = await TestCase.findById(tc._id)
    .populate('project', 'projectCode name')
    .populate('requirement', 'requirementId title')
    .populate('linkedTasks', 'taskCode title status');

  res.status(201).json({ message: 'Test case created', testCase: populated });
});

const updateTestCase = asyncHandler(async (req, res) => {
  if (!QA_OR_MANAGER.includes(req.user.role)) {
    throw new AppError('Forbidden: Only QA Testers or Managers can edit test cases.', 403);
  }
  const tc = await TestCase.findById(req.params.id);
  if (!tc) throw new AppError('Test case not found.', 404);

  const fields = [
    'title',
    'scenario',
    'preconditions',
    'testData',
    'expectedResult',
    'priority',
    'isReusable',
    'isRegression',
    'linkedTasks',
    'requirement',
  ];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) tc[f] = req.body[f];
  });
  if (req.body.steps !== undefined) {
    tc.steps = Array.isArray(req.body.steps)
      ? req.body.steps
      : String(req.body.steps)
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
  }
  tc.updatedBy = req.user._id;
  await tc.save();

  const populated = await TestCase.findById(tc._id)
    .populate('project', 'projectCode name')
    .populate('requirement', 'requirementId title')
    .populate('linkedTasks', 'taskCode title status');
  res.json({ message: 'Test case updated', testCase: populated });
});

const listTestRuns = asyncHandler(async (req, res) => {
  const { testCase, task, requirement, sprint, status, environment } = req.query;
  const filter = {};
  if (testCase) filter.testCase = testCase;
  if (task) filter.task = task;
  if (requirement) filter.requirement = requirement;
  if (sprint) filter.sprint = sprint;
  if (status) filter.status = status;
  if (environment) filter.environment = environment;

  const runs = await TestRun.find(filter)
    .populate('testCase', 'testCaseId title expectedResult requirement')
    .populate('task', 'taskCode title status')
    .populate('requirement', 'requirementId title')
    .populate('sprint', 'sprintId name')
    .populate('tester', 'name email role')
    .sort({ executedAt: -1, createdAt: -1 })
    .limit(200);

  res.json({ testRuns: runs });
});

const executeTestRun = asyncHandler(async (req, res) => {
  if (!QA_OR_MANAGER.includes(req.user.role)) {
    throw new AppError('Forbidden: Only QA Testers or Managers can record test executions.', 403);
  }
  const { testCase, task, buildVersion, environment, executedAt, actualResult, evidence, status } = req.body;

  const tc = await TestCase.findById(testCase).populate('requirement', 'requirementId project');
  if (!tc) throw new AppError('Test case not found.', 404);

  let taskDoc = null;
  if (task) {
    taskDoc = await Task.findById(task);
    if (!taskDoc) throw new AppError('Linked task not found.', 404);
    // Automatically link task to reusable test case if not already linked
    if (!tc.linkedTasks.some((id) => id.toString() === taskDoc._id.toString())) {
      tc.linkedTasks.push(taskDoc._id);
      await tc.save();
    }
  }

  const seq = await Counter.getNextSequence('runCode');
  const runCode = `RUN-${String(seq).padStart(4, '0')}`;

  const run = await TestRun.create({
    runCode,
    testCase: tc._id,
    task: taskDoc ? taskDoc._id : undefined,
    requirement: tc.requirement?._id || tc.requirement,
    sprint: taskDoc?.sprint || undefined,
    project: tc.project || taskDoc?.project || tc.requirement?.project,
    tester: req.user._id,
    buildVersion: buildVersion || 'v1.0.0',
    environment: environment || 'QA',
    executedAt: executedAt || new Date(),
    actualResult: actualResult || '',
    evidence: evidence || '',
    status: status || 'Not Run',
  });

  // If a run fails on a signed-off task, revoke sign-off
  if (taskDoc && status === 'Fail' && taskDoc.qaSignedOff) {
    taskDoc.qaSignedOff = false;
    await taskDoc.save();
  }

  await logActivity({
    actor: req.user,
    action: 'TESTRUN_EXECUTED',
    entityType: 'TestRun',
    entityId: run._id,
    entityCode: `${tc.testCaseId} (${run.runCode})`,
    task: taskDoc?._id,
    summary: `${req.user.name} executed ${tc.testCaseId} -> ${run.status} (${run.environment} ${run.buildVersion})`,
  });

  const populated = await TestRun.findById(run._id)
    .populate('testCase', 'testCaseId title expectedResult')
    .populate('task', 'taskCode title status')
    .populate('requirement', 'requirementId title')
    .populate('tester', 'name email');

  emitRealtimeEvent('qa:run', populated);
  res.status(201).json({ message: 'Test run recorded', testRun: populated });
});

const getQaWorkQueue = asyncHandler(async (req, res) => {
  const { project, sprint } = req.query;
  const taskFilter = {
    $or: [{ status: 'Ready for QA' }, { qaRequired: true }],
  };
  if (project) taskFilter.project = project;
  if (sprint) taskFilter.sprint = sprint;

  const [readyTasks, allRequirements, testCases, testRuns, bugs] = await Promise.all([
    Task.find(taskFilter)
      .populate('project', 'projectCode name')
      .populate('sprint', 'sprintId name state')
      .populate('requirement', 'requirementId title status')
      .populate('assignee', 'name email role')
      .sort({ updatedAt: -1 }),
    Requirement.find(project ? { project } : {}).populate('project', 'projectCode name'),
    TestCase.find(project ? { project } : {}).populate('requirement', 'requirementId title'),
    TestRun.find(project ? { project } : {}).sort({ executedAt: -1, createdAt: -1 }),
    Bug.find(project ? { project } : {}),
  ]);

  const queueItems = readyTasks.map((task) => {
    const relatedTCs = testCases.filter(
      (tc) =>
        tc.linkedTasks.some((id) => id.toString() === task._id.toString()) ||
        (task.requirement && tc.requirement?._id.toString() === task.requirement._id.toString())
    );

    const tcStatuses = relatedTCs.map((tc) => {
      const latest = testRuns.find(
        (r) =>
          r.testCase.toString() === tc._id.toString() &&
          (!r.task || r.task.toString() === task._id.toString())
      );
      return {
        testCase: tc,
        latestRun: latest || null,
        status: latest ? latest.status : 'Not Run',
      };
    });

    const openBugs = bugs.filter(
      (b) => b.task && b.task.toString() === task._id.toString() && UNRESOLVED_BUG_STATUSES.includes(b.status)
    );

    return {
      task,
      testCases: tcStatuses,
      counts: {
        total: tcStatuses.length,
        pass: tcStatuses.filter((c) => c.status === 'Pass').length,
        fail: tcStatuses.filter((c) => c.status === 'Fail').length,
        blocked: tcStatuses.filter((c) => c.status === 'Blocked').length,
        notRun: tcStatuses.filter((c) => c.status === 'Not Run').length,
      },
      openBugsCount: openBugs.length,
      openBugs,
    };
  });

  const requirementsWithoutTests = allRequirements.filter(
    (r) => !testCases.some((tc) => tc.requirement && tc.requirement._id.toString() === r._id.toString())
  );

  res.json({
    queueItems,
    requirementsWithoutTests,
    coverageSummary: {
      totalRequirements: allRequirements.length,
      coveredRequirements: allRequirements.length - requirementsWithoutTests.length,
      uncoveredCount: requirementsWithoutTests.length,
    },
  });
});

const getQaMetrics = asyncHandler(async (req, res) => {
  const [requirements, testCases, testRuns, tasks] = await Promise.all([
    Requirement.find().populate('project', 'projectCode name'),
    TestCase.find(),
    TestRun.find().sort({ executedAt: -1, createdAt: -1 }),
    Task.find({ sprint: { $ne: null } }).populate('sprint', 'sprintId name state'),
  ]);

  const requirementMetrics = requirements.map((r) => {
    const tcs = testCases.filter((tc) => tc.requirement.toString() === r._id.toString());
    const counts = { Pass: 0, Fail: 0, Blocked: 0, 'Not Run': 0 };
    tcs.forEach((tc) => {
      const latest = testRuns.find((run) => run.testCase.toString() === tc._id.toString());
      const st = latest ? latest.status : 'Not Run';
      counts[st] = (counts[st] || 0) + 1;
    });
    return {
      requirement: r,
      totalCases: tcs.length,
      ...counts,
    };
  });

  // Sprint-wise QA metrics
  const sprintMap = {};
  tasks.forEach((t) => {
    if (!t.sprint) return;
    const sId = t.sprint._id.toString();
    if (!sprintMap[sId]) {
      sprintMap[sId] = {
        sprint: t.sprint,
        Pass: 0,
        Fail: 0,
        Blocked: 0,
        'Not Run': 0,
        readyForQaTasks: 0,
      };
    }
    if (t.status === 'Ready for QA') sprintMap[sId].readyForQaTasks += 1;
  });

  testRuns.forEach((run) => {
    if (!run.sprint) return;
    const sId = run.sprint.toString();
    if (sprintMap[sId]) {
      sprintMap[sId][run.status] = (sprintMap[sId][run.status] || 0) + 1;
    }
  });

  res.json({
    requirementMetrics,
    sprintMetrics: Object.values(sprintMap),
  });
});

const signOffTask = asyncHandler(async (req, res) => {
  if (!QA_OR_MANAGER.includes(req.user.role)) {
    throw new AppError('Forbidden: Only QA Testers or Managers can perform QA sign-off.', 403);
  }
  const task = await Task.findById(req.params.taskId);
  if (!task) throw new AppError('Task not found.', 404);

  const { releaseVersion = 'v1.0.0', environment = 'QA', notes = '', autoComplete = true } = req.body;

  //Temporarily treat qaSignedOff as true to check all test runs & bugs first
  const prevSigned = task.qaSignedOff;
  task.qaSignedOff = true;
  const gate = await validateTaskDoneGate(task);
  if (!gate.allowed) {
    task.qaSignedOff = prevSigned;
    throw new AppError(`QA Sign-Off blocked: ${gate.reasons.join(' ')}`, 400, {
      reasons: gate.reasons,
      qaSummary: gate.qaSummary,
    });
  }

  task.qaSignedOff = true;
  task.qaSignedOffBy = req.user._id;
  task.qaSignedOffAt = new Date();
  task.releaseVersion = releaseVersion;

  if (autoComplete && task.status !== 'Done') {
    const prev = task.status;
    task.status = 'Done';
    task.completedAt = new Date();
    task.stageHistory.push({
      fromStatus: prev,
      toStatus: 'Done',
      changedBy: req.user._id,
    });
  }
  await task.save();

  const signOff = await ReleaseSignOff.create({
    project: task.project,
    sprint: task.sprint,
    task: task._id,
    releaseVersion,
    environment,
    status: 'QA Passed / Signed Off',
    signedOffBy: req.user._id,
    notes,
    checklistSummary: gate.qaSummary || {},
  });

  await logActivity({
    actor: req.user,
    action: 'QA_SIGNED_OFF',
    entityType: 'ReleaseSignOff',
    entityId: signOff._id,
    entityCode: task.taskCode,
    task: task._id,
    summary: `${req.user.name} signed off ${task.taskCode} for ${environment} (${releaseVersion})`,
  });

  if (task.assignee) {
    await notifyUser({
      recipientId: task.assignee,
      actorId: req.user._id,
      type: 'signoff',
      title: `QA Signed Off: ${task.taskCode}`,
      message: `${req.user.name} signed off "${task.title}" (${releaseVersion} - ${environment}).`,
      link: `/tasks/${task._id}`,
    });
  }

  emitRealtimeEvent('task:updated', task);
  emitRealtimeEvent('qa:signoff', signOff);

  res.status(201).json({
    message: `QA Sign-Off completed for ${task.taskCode}`,
    signOff,
    task,
  });
});

const listReleaseSignOffs = asyncHandler(async (req, res) => {
  const { project, sprint, environment } = req.query;
  const filter = {};
  if (project) filter.project = project;
  if (sprint) filter.sprint = sprint;
  if (environment) filter.environment = environment;

  const signOffs = await ReleaseSignOff.find(filter)
    .populate('project', 'projectCode name')
    .populate('sprint', 'sprintId name state')
    .populate('task', 'taskCode title status')
    .populate('signedOffBy', 'name email role')
    .sort({ signedOffAt: -1 });

  res.json({ signOffs });
});

module.exports = {
  listTestCases,
  createTestCase,
  updateTestCase,
  listTestRuns,
  executeTestRun,
  getQaWorkQueue,
  getQaMetrics,
  signOffTask,
  listReleaseSignOffs,
};
