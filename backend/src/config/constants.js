const ROLES = {
  MANAGER: 'Manager',
  USER: 'User',
  PROJECT_MANAGER: 'Project Manager',
  DEVELOPER: 'Developer',
  QA_TESTER: 'QA Tester',
};

const ALL_ROLES = Object.values(ROLES);
const MANAGER_ROLES = [ROLES.MANAGER, ROLES.PROJECT_MANAGER];

const BASIC_TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
const DEV_TASK_STATUSES = [
  'Backlog',
  'To Do',
  'In Progress',
  'Code Review',
  'Ready for QA',
  'Done',
  'Rework',
];
const ALL_TASK_STATUSES = Array.from(new Set([...BASIC_TASK_STATUSES, ...DEV_TASK_STATUSES]));

// Valid developer stage transitions for development workflow tasks
const DEV_TRANSITIONS = {
  Backlog: ['To Do', 'In Progress'],
  'To Do': ['Backlog', 'In Progress'],
  'In Progress': ['To Do', 'Code Review', 'Ready for QA', 'Done', 'Completed'],
  'Code Review': ['In Progress', 'Ready for QA', 'Rework'],
  'Ready for QA': ['Done', 'Rework', 'In Progress'],
  Rework: ['In Progress', 'Code Review', 'Ready for QA'],
  Done: ['Rework', 'In Progress'],
};

const REQUIREMENT_STATUSES = ['Draft', 'Approved', 'In Development', 'In QA', 'Completed'];
const SPRINT_STATES = ['Planned', 'Active', 'Closed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const TEST_RUN_STATUSES = ['Not Run', 'Pass', 'Fail', 'Blocked'];
const ENVIRONMENTS = ['Dev', 'QA', 'Staging', 'Production'];
const BUG_STATUSES = [
  'Open',
  'Assigned',
  'In Progress',
  'Fixed',
  'Ready for Retest',
  'Closed',
  'Reopened',
];
const BUG_SEVERITIES = ['Minor', 'Major', 'Critical', 'Blocker'];
const UNRESOLVED_BUG_STATUSES = ['Open', 'Assigned', 'In Progress', 'Fixed', 'Ready for Retest', 'Reopened'];

module.exports = {
  ROLES,
  ALL_ROLES,
  MANAGER_ROLES,
  BASIC_TASK_STATUSES,
  DEV_TASK_STATUSES,
  ALL_TASK_STATUSES,
  DEV_TRANSITIONS,
  REQUIREMENT_STATUSES,
  SPRINT_STATES,
  PRIORITIES,
  TEST_RUN_STATUSES,
  ENVIRONMENTS,
  BUG_STATUSES,
  BUG_SEVERITIES,
  UNRESOLVED_BUG_STATUSES,
};
