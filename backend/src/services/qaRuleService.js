const TestCase = require('../models/TestCase');
const TestRun = require('../models/TestRun');
const Bug = require('../models/Bug');
const Task = require('../models/Task');
const { UNRESOLVED_BUG_STATUSES } = require('../config/constants');

/**
 * Evaluates whether a task is eligible to move to Done/Completed.
 * Enforces dependency completion and QA Sign-Off / blocking defect rules for QA-required tasks.
 */
const validateTaskDoneGate = async (task) => {
  const reasons = [];

  // Check task dependencies
  if (Array.isArray(task.dependencies) && task.dependencies.length > 0) {
    const depTasks = await Task.find({ _id: { $in: task.dependencies } }).select('taskCode title status');
    const unfinishedDeps = depTasks.filter((d) => !['Completed', 'Done'].includes(d.status));
    if (unfinishedDeps.length > 0) {
      reasons.push(
        `Blocked by unfinished dependencies: ${unfinishedDeps.map((d) => d.taskCode).join(', ')}`
      );
    }
  }

  // Check open task blockers
  const openBlockers = (task.blockers || []).filter((b) => b.status === 'Open');
  if (openBlockers.length > 0) {
    reasons.push(`Task has ${openBlockers.length} unresolved blocker(s).`);
  }

  // For QA-required tasks, enforce test runs pass, zero unresolved bugs, and QA sign-off
  let qaSummary = null;
  if (task.qaRequired) {
    const tcFilter = task.requirement
      ? { $or: [{ linkedTasks: task._id }, { requirement: task.requirement }] }
      : { linkedTasks: task._id };

    const testCases = await TestCase.find(tcFilter).select('_id testCaseId title');

    let passedCount = 0;
    let failedCount = 0;
    let blockedCount = 0;
    let notRunCount = 0;

    if (testCases.length === 0) {
      reasons.push('QA-required task has no linked test cases.');
    } else {
      for (const tc of testCases) {
        const latestRun = await TestRun.findOne({
          testCase: tc._id,
          ...(task.requirement ? { $or: [{ task: task._id }, { requirement: task.requirement }] } : { task: task._id }),
        }).sort({ executedAt: -1, createdAt: -1 });

        if (!latestRun || latestRun.status === 'Not Run') {
          notRunCount += 1;
        } else if (latestRun.status === 'Pass') {
          passedCount += 1;
        } else if (latestRun.status === 'Fail') {
          failedCount += 1;
        } else if (latestRun.status === 'Blocked') {
          blockedCount += 1;
        }
      }

      if (notRunCount > 0) {
        reasons.push(`${notRunCount} required test case(s) have not been executed yet.`);
      }
      if (failedCount > 0) {
        reasons.push(`${failedCount} required test case(s) are currently failing.`);
      }
      if (blockedCount > 0) {
        reasons.push(`${blockedCount} required test case(s) are blocked.`);
      }
    }

    const unresolvedBugs = await Bug.find({
      task: task._id,
      status: { $in: UNRESOLVED_BUG_STATUSES },
    }).select('bugId status severity');

    if (unresolvedBugs.length > 0) {
      reasons.push(
        `Unresolved defect(s) remain open: ${unresolvedBugs.map((b) => `${b.bugId} (${b.status})`).join(', ')}`
      );
    }

    if (!task.qaSignedOff) {
      reasons.push('QA Tester sign-off is required before marking this task Done.');
    }

    qaSummary = {
      totalTestCases: testCases.length,
      passedCount,
      failedCount,
      blockedCount,
      notRunCount,
      unresolvedBugsCount: unresolvedBugs.length,
      qaSignedOff: task.qaSignedOff,
    };
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    qaSummary,
  };
};

module.exports = { validateTaskDoneGate };
