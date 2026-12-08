require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Session = require('../models/Session');
const Project = require('../models/Project');
const Requirement = require('../models/Requirement');
const Sprint = require('../models/Sprint');
const Task = require('../models/Task');
const TestCase = require('../models/TestCase');
const TestRun = require('../models/TestRun');
const Bug = require('../models/Bug');
const ReleaseSignOff = require('../models/ReleaseSignOff');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const Counter = require('../models/Counter');

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'DemoPass123!';

const seed = async () => {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Session.deleteMany({}),
    Project.deleteMany({}),
    Requirement.deleteMany({}),
    Sprint.deleteMany({}),
    Task.deleteMany({}),
    TestCase.deleteMany({}),
    TestRun.deleteMany({}),
    Bug.deleteMany({}),
    ReleaseSignOff.deleteMany({}),
    ActivityLog.deleteMany({}),
    Notification.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  // Create demo users covering Core MVP + Additional roles
  const [manager, basicUser, pm, devA, qaTester] = await User.create([
    {
      name: 'Maya Manager',
      email: 'manager@demo.local',
      password: DEMO_PASSWORD,
      role: 'Manager',
      avatarColor: '#4f46e5',
    },
    {
      name: 'Sam User',
      email: 'user@demo.local',
      password: DEMO_PASSWORD,
      role: 'User',
      avatarColor: '#0891b2',
    },
    {
      name: 'Priya PM',
      email: 'pm@demo.local',
      password: DEMO_PASSWORD,
      role: 'Project Manager',
      avatarColor: '#7c3aed',
    },
    {
      name: 'Alex Developer',
      email: 'dev@demo.local',
      password: DEMO_PASSWORD,
      role: 'Developer',
      avatarColor: '#059669',
    },
    {
      name: 'Quinn QA',
      email: 'qa@demo.local',
      password: DEMO_PASSWORD,
      role: 'QA Tester',
      avatarColor: '#d97706',
    },
  ]);

  // Project
  const project = await Project.create({
    projectCode: 'PRJ-001',
    name: 'Core Platform Portal',
    description: 'Collaborative Task Manager enterprise portal release',
    owner: manager._id,
    members: [manager._id, basicUser._id, pm._id, devA._id, qaTester._id],
    status: 'Active',
  });

  // Requirement REQ-001 + REQ-002 (missing coverage example)
  const req1 = await Requirement.create({
    requirementId: 'REQ-001',
    project: project._id,
    title: 'User Authentication & JWT Session Management',
    description: 'Users must be able to sign up, log in with hashed passwords, and maintain JWT sessions.',
    acceptanceCriteria: 'Valid credentials return JWT; invalid credentials return 401; protected routes require Bearer token.',
    priority: 'Critical',
    owner: pm._id,
    status: 'In Development',
    createdBy: manager._id,
  });

  await Requirement.create({
    requirementId: 'REQ-002',
    project: project._id,
    title: 'CSV Task Export & Filtering',
    description: 'Allow exporting filtered tasks as CSV.',
    acceptanceCriteria: 'CSV includes code, title, status, priority, and assignee.',
    priority: 'Medium',
    owner: pm._id,
    status: 'Approved',
    createdBy: manager._id,
  });

  // Sprint 1
  const now = new Date();
  const inTwoWeeks = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const sprint1 = await Sprint.create({
    sprintId: 'SPRINT-1',
    project: project._id,
    name: 'Sprint 1 - Auth & Core Delivery',
    goal: 'Complete authentication, MVP task workflows, and QA verification.',
    startDate: now,
    endDate: inTwoWeeks,
    state: 'Active',
    createdBy: manager._id,
  });

  // TASK-001 (Advanced SDLC task) + TASK-002 (Core MVP task for User)
  const task1 = await Task.create({
    taskCode: 'TASK-001',
    title: 'Implement JWT Login & Session Validation',
    description: 'Build backend JWT auth endpoints, password hashing, and login form validation.',
    assignee: devA._id,
    createdBy: manager._id,
    status: 'In Progress',
    workflowType: 'development',
    priority: 'High',
    startDate: now,
    dueDate: inTwoWeeks,
    project: project._id,
    requirement: req1._id,
    sprint: sprint1._id,
    qaRequired: true,
    estimatedHours: 8,
    loggedHours: 3,
    workLogs: [{ user: devA._id, hours: 3, note: 'Implemented JWT signing and bcrypt password verification' }],
    codeBranch: 'feat/TASK-001-jwt-auth',
    stageHistory: [
      { fromStatus: null, toStatus: 'To Do', changedBy: manager._id },
      { fromStatus: 'To Do', toStatus: 'In Progress', changedBy: devA._id },
    ],
  });

  const task2 = await Task.create({
    taskCode: 'TASK-002',
    title: 'Review Onboarding Checklist',
    description: 'Basic MVP task assigned to standard User for verifying status updates.',
    assignee: basicUser._id,
    createdBy: manager._id,
    status: 'Pending',
    workflowType: 'basic',
    priority: 'Medium',
    startDate: now,
    dueDate: inTwoWeeks,
    qaRequired: false,
    stageHistory: [{ fromStatus: null, toStatus: 'Pending', changedBy: manager._id }],
  });

  const task3 = await Task.create({
    taskCode: 'TASK-003',
    title: 'Add Dark Mode Persistence',
    description: 'Backlog item ready for sprint allocation.',
    createdBy: manager._id,
    status: 'Backlog',
    workflowType: 'development',
    priority: 'Low',
    project: project._id,
    estimatedHours: 4,
    stageHistory: [{ fromStatus: null, toStatus: 'Backlog', changedBy: manager._id }],
  });

  // QA Test Cases against REQ-001
  await TestCase.create([
    {
      testCaseId: 'TC-001',
      project: project._id,
      requirement: req1._id,
      linkedTasks: [task1._id],
      title: 'Valid user login returns JWT token',
      scenario: 'Login with valid email and password',
      preconditions: 'User account exists in database',
      steps: ['Open /login', 'Enter valid credentials', 'Click Sign In'],
      testData: 'user@demo.local',
      expectedResult: 'HTTP 200 with JWT token and redirect to Dashboard',
      priority: 'Critical',
      isReusable: true,
      isRegression: true,
      createdBy: qaTester._id,
    },
    {
      testCaseId: 'TC-002',
      project: project._id,
      requirement: req1._id,
      linkedTasks: [task1._id],
      title: 'Invalid password returns 401 validation error',
      scenario: 'Login with incorrect password',
      preconditions: 'User account exists',
      steps: ['Open /login', 'Enter wrong password', 'Click Sign In'],
      testData: 'wrongpass',
      expectedResult: 'HTTP 401 with clear inline error message',
      priority: 'High',
      isReusable: true,
      isRegression: true,
      createdBy: qaTester._id,
    },
  ]);

  // Activity Logs
  await ActivityLog.create([
    {
      actor: manager._id,
      actorName: manager.name,
      actorRole: manager.role,
      action: 'TASK_CREATED',
      entityType: 'Task',
      entityId: task1._id,
      entityCode: task1.taskCode,
      task: task1._id,
      summary: `${manager.name} created task ${task1.taskCode} and assigned to ${devA.name}`,
    },
    {
      actor: manager._id,
      actorName: manager.name,
      actorRole: manager.role,
      action: 'TASK_CREATED',
      entityType: 'Task',
      entityId: task2._id,
      entityCode: task2.taskCode,
      task: task2._id,
      summary: `${manager.name} created task ${task2.taskCode} and assigned to ${basicUser.name}`,
    },
    {
      actor: manager._id,
      actorName: manager.name,
      actorRole: manager.role,
      action: 'TASK_CREATED',
      entityType: 'Task',
      entityId: task3._id,
      entityCode: task3.taskCode,
      task: task3._id,
      summary: `${manager.name} created backlog task ${task3.taskCode}`,
    },
  ]);

  // Sync counters
  await Counter.create([
    { _id: 'projectCode', seq: 1 },
    { _id: 'requirementId', seq: 2 },
    { _id: 'sprintId', seq: 1 },
    { _id: 'taskCode', seq: 3 },
    { _id: 'testCaseId', seq: 2 },
  ]);

  console.log('Seed completed successfully!');
  console.log('Demo Accounts (Password: ' + DEMO_PASSWORD + '):');
  console.log('  Manager:         manager@demo.local');
  console.log('  User (MVP):      user@demo.local');
  console.log('  Project Manager: pm@demo.local');
  console.log('  Developer:       dev@demo.local');
  console.log('  QA Tester:       qa@demo.local');

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
