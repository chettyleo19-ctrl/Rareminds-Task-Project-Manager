# Collaborative Task Manager — Full Stack Assessment

A full-stack **Collaborative Task Manager** web application built with **React.js, Tailwind CSS, Zustand + React Context API, Node.js, Express, Socket.io, and MongoDB (Mongoose)** — implementing the complete **Core MVP** and all **Additional Features (SDLC, Requirements, Sprints, Developer Tracking, QA Test Cases & Execution, Bug Tracking & Retesting, QA Sign-Off, Analytics, Real-Time WebSockets, Swagger/Postman Docs, Docker & Automated Tests)**.

---

## Architecture Overview

```
+-------------------------------------------------------------------+
|                        Frontend (React + Vite)                    |
|  - Tailwind CSS + Functional Dark Mode                            |
|  - Zustand Stores (Auth, Theme) + React Context (Socket.io Live)  |
|  - Pages: Login/Signup, Dashboard, Tasks, TaskDetail, Kanban,     |
|           Projects & Traceability, Sprints, QA, Bugs, Releases    |
+---------------------------------+---------------------------------+
                                  | REST (JWT Bearer) + Socket.io
                                  v
+-------------------------------------------------------------------+
|                     Backend (Node.js + Express)                   |
|  - JWT Auth & Session Management (bcryptjs + Session collection)  |
|  - Role-Based Access Control (Manager, User, PM, Dev, QA Tester)  |
|  - Express Rate Limiting + Helmet + express-validator             |
|  - QA Gate & Workflow Transition Rules Engine                     |
|  - Swagger OpenAPI (/api-docs) + Socket.io Realtime Broadcaster   |
+---------------------------------+---------------------------------+
                                  | Mongoose ODM
                                  v
+-------------------------------------------------------------------+
|                         MongoDB Database                          |
|  Collections: User, Session, Task, ActivityLog, Project,          |
|  Requirement, Sprint, TestCase, TestRun, Bug, ReleaseSignOff,     |
|  Notification, Counter                                            |
+-------------------------------------------------------------------+
```

---

## Features Completed

### Core MVP
1. **Authentication & Session Management**:
   - JWT signup & login (`/api/auth/signup`, `/api/auth/login`), hashed passwords (`bcryptjs`), active session tracking (`Session` collection), logout token revocation (`/api/auth/logout`), and protected routes/endpoints.
2. **Role-Based Access Control (Backend-enforced)**:
   - **Manager / Project Manager**: Create, assign, edit, and delete tasks; view tasks created by them and overall work.
   - **User**: View only their assigned tasks and update the status of their own assigned tasks (including marking `Completed`); blocked from creating, editing, deleting, or viewing others' tasks (`403 Forbidden`).
3. **Task Management & Basic Dashboard**:
   - Task CRUD with title, description, assignee, status, priority, start/due dates.
   - Dashboard showing "Tasks Assigned to Me" and (for Managers) "Tasks Created by Me" with current statuses.
4. **Frontend**:
   - Responsive React.js + Tailwind CSS pages, Zustand + React Context state management, functional dark-mode toggle (`localStorage` persisted), form validation, loading/empty/error states.
5. **Backend & Activity Logs**:
   - Express REST APIs, `express-rate-limit` rate limiting, separate `ActivityLog` MongoDB collection tracking task creation, assignment, status changes, edits, and deletions.

### Additional Features
1. **Project & Requirement Management**: Projects, Requirements (`REQ-001`) with acceptance criteria, priority, owner, status flow (`Draft -> Approved -> In Development -> In QA -> Completed`), full **Traceability Matrix** & missing coverage alerts.
2. **Sprint Planning & Task Allocation**: Sprints (`SPRINT-1`) with goal, start/end dates, state (`Planned / Active / Closed`), backlog allocation, subtask support, assignee workload, pre-closure readiness summary, and carry-forward of unfinished tasks.
3. **Developer Tracking & Workflows**: `Developer` and `Project Manager` roles; development workflow (`Backlog -> To Do -> In Progress -> Code Review -> Ready for QA -> Rework -> Done`); progress comments (`@mentions`), working-hours estimates/logs, blockers with ownership, branch/PR/commit links, reassignment & stage history.
4. **QA Test Cases Linked to Requirements**: `QA Tester` role, QA work queue, multiple test cases per requirement (`TC-001`) with preconditions, steps, test data, expected result, priority, editing/reuse, and missing coverage report.
5. **QA Test Execution & Results**: `Ready for QA` queue, historical `TestRun` records (`Not Run / Pass / Fail / Blocked`) preserving evidence across retests, requirement-wise & sprint-wise QA counts.
6. **Bug Tracking, Fixes & Retesting**: Report bugs from failed test runs (`BUG-001`), track reproduction steps, severity, environment, `Open -> Assigned -> In Progress -> Fixed -> Ready for Retest -> Closed` (+ `Reopened`), fix notes & PR link, QA-only close/reopen enforcement.
7. **QA Sign-Off & Release Readiness**: Tasks with `qaRequired: true` cannot move to `Done` until required test runs pass, zero blocking bugs remain open, and QA Tester records `QA Passed / Signed Off` with release version and environment (`Dev / QA / Production`).
8. **Advanced Dashboards & Reporting**: Role-specific dashboards + visual Workload, Sprint Progress/Velocity, Time Tracking, and Defect Trend charts.
9. **Productivity & UI Enhancements**: Real-time Socket.io updates, drag-and-drop Kanban board, pagination, search/filters, dependency tracking, in-app notifications, CSV export.
10. **Technical & DevOps Enhancements**: Automated Jest + Supertest API & workflow tests, Swagger UI (`/api-docs`), Postman collection (`docs/postman_collection.json`), seed script, and Docker/Compose files.

---

## Setup & Running Locally

### Prerequisites
- Node.js v18+ (tested on Node v26)
- MongoDB 6+ / 8+ running locally (or Docker)

### 1. Configure Environment
```bash
cp backend/.env.example backend/.env
```
Default `backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/collaborative_task_manager
JWT_SECRET=ctm_dev_super_secret_jwt_key_change_in_production
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Seed Sample Data (Demo Accounts + MVP & Advanced Scenario)
Make sure MongoDB (`mongod`) is running on `127.0.0.1:27017`, then run:
```bash
npm run seed
```

### 4. Start Development Servers
Run backend and frontend in separate terminals:
```bash
npm run dev:backend
npm run dev:frontend
```
- **Frontend UI**: http://localhost:5173
- **Backend API**: http://localhost:5000/api
- **Swagger API Docs**: http://localhost:5000/api-docs
- **Postman Collection**: `docs/postman_collection.json`

### 5. Run with Docker
```bash
docker compose up --build
```

### 6. Run Automated Tests
```bash
npm test
```

---

## Sample Seeded Roles & Demo Logins

*(All demo accounts share the local seed password `DemoPass123!` configured via `SEED_DEMO_PASSWORD` — change before any non-local deployment.)*

| Role | Email | Capabilities |
|---|---|---|
| **Manager** | `manager@demo.local` | Core MVP + Project/Sprint/Task creation, assignment, edit, delete |
| **User** | `user@demo.local` | Core MVP standard user: view assigned tasks & update own task status |
| **Project Manager** | `pm@demo.local` | Manage projects, requirements, sprints, and tasks |
| **Developer** | `dev@demo.local` | Sprint tasks, stage transitions, PR/branch links, worklogs, bug fixes |
| **QA Tester** | `qa@demo.local` | Test case design, historical test runs, bug reporting/retesting, QA sign-off |

---

## Walkthrough: MVP & End-to-End Advanced Flow

### MVP Demonstration
1. Log in as **Manager** (`manager@demo.local`).
2. Go to **Tasks -> New Task**, create a Basic MVP task, and assign it to **Sam User** (`user@demo.local`).
3. Log out and log in as **Sam User** (`user@demo.local`).
4. View the assigned task on the **Dashboard** or **Tasks** page and change its status to **Completed**.
5. Log back in as **Manager** to verify the task is **Completed** and inspect the **Activity Logs** timeline.

### End-to-End Advanced Scenario
1. **Requirement**: Inspect `REQ-001` under **Projects & Reqs**.
2. **Sprint**: Inspect `SPRINT-1` and `TASK-001` assigned to **Alex Developer**.
3. **QA Design**: View `TC-001` & `TC-002` linked to `REQ-001` in **QA & Test Runs**.
4. **Development**: Log in as **Developer** (`dev@demo.local`), add PR/branch links on `TASK-001`, and move it to **Ready for QA**.
5. **Failure & Bug**: Log in as **QA Tester** (`qa@demo.local`), run `TC-002` as **Fail**, and click **Report Bug** (`BUG-001`).
6. **Fix & Retest**: Developer fixes `BUG-001` and marks **Ready for Retest**; QA retests `TC-002` as **Pass** and closes `BUG-001`.
7. **Sign-Off**: QA approves sign-off in **QA Sign-Off** (or Task Details), moving `TASK-001` to **Done** and updating the sprint dashboard.

---

## AI Tools Used
- **Antigravity (Google DeepMind / Gemini)**: Used to scaffold the full-stack architecture, implement Mongoose schemas, RBAC/QA enforcement services, React + Tailwind CSS frontend components, Swagger/Postman documentation, and Jest + Supertest automated integration tests.
