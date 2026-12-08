const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Collaborative Task Manager API',
    version: '1.0.0',
    description:
      'REST API for Core MVP (JWT Auth, RBAC, Task CRUD, Activity Logs) and Additional Features (Projects, Requirements, Sprints, Developer Tracking, QA Test Cases/Runs, Bug Tracking, QA Sign-Off, Analytics).',
  },
  servers: [{ url: 'http://localhost:5000', description: 'Local Development Server' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/api/health': {
      get: {
        summary: 'Health check',
        security: [],
        responses: { 200: { description: 'Server healthy' } },
      },
    },
    '/api/auth/signup': {
      post: {
        summary: 'Register a new user',
        security: [],
        responses: { 201: { description: 'User created with JWT token' } },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Authenticate user and create session',
        security: [],
        responses: { 200: { description: 'Authenticated with JWT token' } },
      },
    },
    '/api/auth/me': {
      get: { summary: 'Get authenticated user profile', responses: { 200: { description: 'User object' } } },
    },
    '/api/tasks': {
      get: { summary: 'List tasks with pagination, search, filters, and RBAC scoping', responses: { 200: { description: 'Paginated tasks' } } },
      post: { summary: 'Create task (Manager / Project Manager only)', responses: { 201: { description: 'Task created' } } },
    },
    '/api/tasks/{id}': {
      get: { summary: 'Get task details, subtasks, and activity logs', responses: { 200: { description: 'Task details' } } },
      put: { summary: 'Update task details (Manager / Project Manager only)', responses: { 200: { description: 'Task updated' } } },
      delete: { summary: 'Delete task (Manager / Project Manager only)', responses: { 200: { description: 'Task deleted' } } },
    },
    '/api/tasks/{id}/status': {
      patch: { summary: 'Update task status or workflow stage with RBAC & QA gate checks', responses: { 200: { description: 'Status updated' } } },
    },
    '/api/projects': {
      get: { summary: 'List projects', responses: { 200: { description: 'Projects list' } } },
      post: { summary: 'Create project', responses: { 201: { description: 'Project created' } } },
    },
    '/api/requirements': {
      get: { summary: 'List requirements', responses: { 200: { description: 'Requirements list' } } },
      post: { summary: 'Create requirement', responses: { 201: { description: 'Requirement created' } } },
    },
    '/api/requirements/traceability': {
      get: { summary: 'Get requirement traceability matrix and missing coverage', responses: { 200: { description: 'Traceability matrix' } } },
    },
    '/api/sprints': {
      get: { summary: 'List sprints with task & hours stats', responses: { 200: { description: 'Sprints list' } } },
      post: { summary: 'Create sprint', responses: { 201: { description: 'Sprint created' } } },
    },
    '/api/sprints/{id}/close': {
      post: { summary: 'Close sprint and carry forward unfinished tasks', responses: { 200: { description: 'Sprint closed' } } },
    },
    '/api/qa/test-cases': {
      get: { summary: 'List QA test cases', responses: { 200: { description: 'Test cases list' } } },
      post: { summary: 'Create QA test case linked to requirement', responses: { 201: { description: 'Test case created' } } },
    },
    '/api/qa/test-runs': {
      get: { summary: 'List historical QA test execution runs', responses: { 200: { description: 'Test runs list' } } },
      post: { summary: 'Record a historical QA test run execution', responses: { 201: { description: 'Test run recorded' } } },
    },
    '/api/qa/tasks/{taskId}/signoff': {
      post: { summary: 'Perform QA Sign-Off and Release Readiness approval for a task', responses: { 201: { description: 'Signed off' } } },
    },
    '/api/bugs': {
      get: { summary: 'List bugs/defects', responses: { 200: { description: 'Bugs list' } } },
      post: { summary: 'Report bug from failed test run or task', responses: { 201: { description: 'Bug created' } } },
    },
    '/api/bugs/{id}/status': {
      patch: { summary: 'Transition bug status (fix, ready for retest, close, reopen)', responses: { 200: { description: 'Bug status updated' } } },
    },
    '/api/dashboard/summary': {
      get: { summary: 'Get role-tailored dashboard metrics and analytics chart data', responses: { 200: { description: 'Dashboard summary' } } },
    },
    '/api/activities': {
      get: { summary: 'List audit / activity logs', responses: { 200: { description: 'Activity logs' } } },
    },
  },
};

module.exports = swaggerSpec;
