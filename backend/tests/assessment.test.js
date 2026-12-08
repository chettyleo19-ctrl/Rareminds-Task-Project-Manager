process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key';
process.env.DISABLE_RATE_LIMIT = 'true';

const request = require('supertest');
const app = require('../src/app');
const { startTestDatabase, clearTestDatabase, stopTestDatabase } = require('./dbHelper');

jest.setTimeout(30000);

beforeAll(async () => {
  await startTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

const signupUser = async (name, email, role = 'User', password = 'Password123!') => {
  const res = await request(app).post('/api/auth/signup').send({ name, email, password, role });
  return res.body;
};

describe('Core MVP: Authentication, RBAC, Task CRUD, and Activity Logs', () => {
  test('Complete MVP Flow: Manager creates/assigns task -> User updates status -> Manager sees updated status & activity log', async () => {
    const manager = await signupUser('Maya Manager', 'maya@test.com', 'Manager');
    const user = await signupUser('Sam User', 'sam@test.com', 'User');
    const otherUser = await signupUser('Other User', 'other@test.com', 'User');

    expect(manager.token).toBeTruthy();
    expect(user.token).toBeTruthy();

    // Protected route rejects unauthenticated access
    const unauthRes = await request(app).get('/api/tasks');
    expect(unauthRes.status).toBe(401);

    // User cannot create tasks (403 Forbidden enforced in backend)
    const userCreateRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ title: 'Unauthorized Task' });
    expect(userCreateRes.status).toBe(403);

    // Manager creates and assigns task to Sam User
    const createRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        title: 'Prepare Quarterly Report',
        description: 'Compile Q4 numbers',
        assignee: user.user._id,
        status: 'Pending',
        priority: 'High',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.task.taskCode).toBe('TASK-001');
    const taskId = createRes.body.task._id;

    // Other user cannot see or update Sam's task
    const otherListRes = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(otherListRes.status).toBe(200);
    expect(otherListRes.body.tasks).toHaveLength(0);

    const otherPatchRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${otherUser.token}`)
      .send({ status: 'Completed' });
    expect(otherPatchRes.status).toBe(403);

    // Sam User logs in, sees assigned task, and marks it Completed
    const userListRes = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${user.token}`);
    expect(userListRes.status).toBe(200);
    expect(userListRes.body.tasks).toHaveLength(1);
    expect(userListRes.body.tasks[0]._id).toBe(taskId);

    // User cannot edit task title/description or delete task
    const userEditRes = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ title: 'Hacked Title' });
    expect(userEditRes.status).toBe(403);

    const userDeleteRes = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(userDeleteRes.status).toBe(403);

    // User updates own task status to Completed
    const completeRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ status: 'Completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.task.status).toBe('Completed');

    // Manager sees updated task and full ActivityLog history
    const mgrDetailRes = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(mgrDetailRes.status).toBe(200);
    expect(mgrDetailRes.body.task.status).toBe('Completed');
    expect(mgrDetailRes.body.activityLogs.length).toBeGreaterThanOrEqual(3);

    // Manager can delete task
    const delRes = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(delRes.status).toBe(200);

    // Session logout revokes JWT
    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${user.token}`);
    const afterLogoutRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${user.token}`);
    expect(afterLogoutRes.status).toBe(401);
  });

  test('Validation & Pagination & CSV Export work properly', async () => {
    const badSignup = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'A', email: 'not-an-email', password: '123' });
    expect(badSignup.status).toBe(400);

    const manager = await signupUser('Mgr', 'mgr2@test.com', 'Manager');
    for (let i = 1; i <= 5; i += 1) {
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${manager.token}`)
        .send({ title: `Batch Task ${i}`, priority: i % 2 === 0 ? 'High' : 'Low' });
    }

    const page1 = await request(app)
      .get('/api/tasks?page=1&limit=2')
      .set('Authorization', `Bearer ${manager.token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.tasks).toHaveLength(2);
    expect(page1.body.pagination.total).toBe(5);
    expect(page1.body.pagination.totalPages).toBe(3);

    const csvRes = await request(app)
      .get('/api/tasks/export/csv')
      .set('Authorization', `Bearer ${manager.token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('TaskCode,Title,Status');
  });
});

describe('End-to-End Advanced Scenario: Requirements -> Sprint -> Dev -> QA Fail/Bug -> Retest -> QA Sign-off', () => {
  test('Full SDLC workflow enforces QA Gate, Bug Retest Rules, Blockers, and Sign-Off', async () => {
    const manager = await signupUser('Maya Manager', 'mgr@test.com', 'Manager');
    const dev = await signupUser('Alex Dev', 'dev@test.com', 'Developer');
    const qa = await signupUser('Quinn QA', 'qa@test.com', 'QA Tester');

    // 1. Project & Requirements (REQ-001 + uncovered REQ-002)
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ name: 'Assessment App' });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.project._id;

    const reqRes = await request(app)
      .post('/api/requirements')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        requirementId: 'REQ-001',
        project: projectId,
        title: 'Login Requirement',
        description: 'Users authenticate with JWT',
        acceptanceCriteria: 'Returns token on valid login and 401 on invalid login',
        priority: 'Critical',
        status: 'Approved',
      });
    expect(reqRes.status).toBe(201);
    const requirementId = reqRes.body.requirement._id;

    await request(app)
      .post('/api/requirements')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        requirementId: 'REQ-002',
        project: projectId,
        title: 'Uncovered Requirement',
        description: 'Should appear in missing coverage',
      });

    // 2. Sprint 1 & TASK-001 assigned to Developer
    const sprintRes = await request(app)
      .post('/api/sprints')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        name: 'Sprint 1',
        project: projectId,
        startDate: '2026-01-01',
        endDate: '2026-01-14',
        state: 'Active',
      });
    expect(sprintRes.status).toBe(201);
    const sprintId = sprintRes.body.sprint._id;

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        title: 'Implement Login Flow',
        assignee: dev.user._id,
        project: projectId,
        requirement: requirementId,
        sprint: sprintId,
        workflowType: 'development',
        qaRequired: true,
        estimatedHours: 6,
      });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.task._id;

    // 3. QA creates TC-001 and TC-002 against REQ-001
    const tc1Res = await request(app)
      .post('/api/qa/test-cases')
      .set('Authorization', `Bearer ${qa.token}`)
      .send({
        requirement: requirementId,
        linkedTasks: [taskId],
        title: 'Valid Login',
        scenario: 'Valid credentials login',
        expectedResult: '200 OK + JWT',
      });
    expect(tc1Res.status).toBe(201);

    const tc2Res = await request(app)
      .post('/api/qa/test-cases')
      .set('Authorization', `Bearer ${qa.token}`)
      .send({
        requirement: requirementId,
        linkedTasks: [taskId],
        title: 'Invalid Login',
        scenario: 'Invalid credentials login',
        expectedResult: '401 Unauthorized',
      });
    expect(tc2Res.status).toBe(201);

    // Verify traceability matrix flags REQ-002 missing coverage
    const traceRes = await request(app)
      .get('/api/requirements/traceability')
      .set('Authorization', `Bearer ${qa.token}`);
    expect(traceRes.status).toBe(200);
    expect(traceRes.body.summary.missingCoverageCount).toBe(1);

    // 4. Developer logs PR, work hours, comment with @mention, blocker, and moves TASK-001 -> Ready for QA
    await request(app)
      .patch(`/api/tasks/${taskId}/dev-links`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ codeBranch: 'feat/login', prLink: 'https://github.com/org/repo/pull/1' });

    const workRes = await request(app)
      .post(`/api/tasks/${taskId}/worklogs`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ hours: 2.5, note: 'Auth handler' });
    expect(workRes.body.task.loggedHours).toBe(2.5);

    const blockerRes = await request(app)
      .post(`/api/tasks/${taskId}/blockers`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ title: 'Waiting on staging env' });
    const blockerId = blockerRes.body.task.blockers[0]._id;

    await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ status: 'In Progress' });

    await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ status: 'Ready for QA' });

    // QA Gate MUST block moving TASK-001 to Done before tests pass, blockers resolved & signoff
    const blockedDoneRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ status: 'Done' });
    expect(blockedDoneRes.status).toBe(400);

    // Resolve blocker
    await request(app)
      .patch(`/api/tasks/${taskId}/blockers/${blockerId}/resolve`)
      .set('Authorization', `Bearer ${dev.token}`);

    // 5. QA executes TC-001 Pass and TC-002 Fail, then creates BUG-001
    await request(app)
      .post('/api/qa/test-runs')
      .set('Authorization', `Bearer ${qa.token}`)
      .send({
        testCase: tc1Res.body.testCase._id,
        task: taskId,
        status: 'Pass',
        buildVersion: 'v1.0.0',
        environment: 'QA',
      });

    const failRunRes = await request(app)
      .post('/api/qa/test-runs')
      .set('Authorization', `Bearer ${qa.token}`)
      .send({
        testCase: tc2Res.body.testCase._id,
        task: taskId,
        status: 'Fail',
        actualResult: 'Returned 500 instead of 401',
        evidence: 'screenshot-1.png',
        buildVersion: 'v1.0.0',
        environment: 'QA',
      });
    expect(failRunRes.status).toBe(201);

    const bugRes = await request(app)
      .post('/api/bugs')
      .set('Authorization', `Bearer ${qa.token}`)
      .send({
        title: '500 Error on invalid password',
        reproductionSteps: 'Submit wrong password',
        expectedResult: '401 error',
        actualResult: '500 Internal Error',
        task: taskId,
        requirement: requirementId,
        testCase: tc2Res.body.testCase._id,
        testRun: failRunRes.body.testRun._id,
        assignedDeveloper: dev.user._id,
      });
    expect(bugRes.status).toBe(201);
    const bugId = bugRes.body.bug._id;

    // 6. Developer fixes BUG-001 -> Ready for Retest; Developer cannot close bug directly
    const devCloseAttempt = await request(app)
      .patch(`/api/bugs/${bugId}/status`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({ status: 'Closed' });
    expect(devCloseAttempt.status).toBe(403);

    await request(app)
      .patch(`/api/bugs/${bugId}/status`)
      .set('Authorization', `Bearer ${dev.token}`)
      .send({
        status: 'Ready for Retest',
        fixNotes: 'Handled invalid password check cleanly',
        prLink: 'https://github.com/org/repo/pull/2',
      });

    // QA Sign-Off MUST fail while BUG-001 is still unresolved and TC-002 failed
    const prematureSignOff = await request(app)
      .post(`/api/qa/tasks/${taskId}/signoff`)
      .set('Authorization', `Bearer ${qa.token}`)
      .send({ releaseVersion: 'v1.0.1', environment: 'QA' });
    expect(prematureSignOff.status).toBe(400);

    // QA retests TC-002 -> Pass (historical Fail run preserved!) and closes BUG-001
    await request(app)
      .post('/api/qa/test-runs')
      .set('Authorization', `Bearer ${qa.token}`)
      .send({
        testCase: tc2Res.body.testCase._id,
        task: taskId,
        status: 'Pass',
        actualResult: 'Now returns 401 cleanly',
        buildVersion: 'v1.0.1',
        environment: 'QA',
      });

    const runsHistoryRes = await request(app)
      .get('/api/qa/test-runs')
      .set('Authorization', `Bearer ${qa.token}`)
      .query({ testCase: tc2Res.body.testCase._id });
    expect(runsHistoryRes.body.testRuns).toHaveLength(2);

    const closeBugRes = await request(app)
      .patch(`/api/bugs/${bugId}/status`)
      .set('Authorization', `Bearer ${qa.token}`)
      .send({ status: 'Closed' });
    expect(closeBugRes.status).toBe(200);

    // 7. QA Signs off and TASK-001 becomes Done; sprint summary & dashboard update
    const signOffRes = await request(app)
      .post(`/api/qa/tasks/${taskId}/signoff`)
      .set('Authorization', `Bearer ${qa.token}`)
      .send({ releaseVersion: 'v1.0.1', environment: 'QA', autoComplete: true });
    expect(signOffRes.status).toBe(201);
    expect(signOffRes.body.task.status).toBe('Done');
    expect(signOffRes.body.task.qaSignedOff).toBe(true);

    // Sprint summary shows clean closure readiness
    const sprintSummaryRes = await request(app)
      .get(`/api/sprints/${sprintId}/summary`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(sprintSummaryRes.status).toBe(200);
    expect(sprintSummaryRes.body.readiness.canCloseCleanly).toBe(true);

    // Close sprint cleanly
    const closeSprintRes = await request(app)
      .post(`/api/sprints/${sprintId}/close`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({});
    expect(closeSprintRes.status).toBe(200);
    expect(closeSprintRes.body.sprint.state).toBe('Closed');

    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${manager.token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.stats.completedCount).toBe(1);
    expect(dashRes.body.stats.openBugsCount).toBe(0);
  });
});
