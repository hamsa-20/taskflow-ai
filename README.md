# TaskFlow

A task management system built with Flask + SQLite (backend) and React (frontend).
Built as an assessment submission for Better Software.

Prioritizes structure, correctness, and change resilience over feature count.

---

## Tech Stack

| Layer      | Technology                  | Why                                                        |
|------------|-----------------------------|------------------------------------------------------------|
| Backend    | Python 3.11 + Flask         | Lightweight, explicit, easy to layer cleanly               |
| Database   | SQLite via SQLAlchemy ORM   | Zero-config for local dev, swap to Postgres with one line  |
| Validation | marshmallow                 | Declarative schemas, separated from route logic            |
| Frontend   | React 18 + Vite             | Fast, component-based, minimal setup                       |
| Tests      | pytest + pytest-flask       | Simple, readable, in-memory DB per test run                |

---

## Project Structures
```
taskflow/
├── README.md
├── claude.md                         # AI guidance and constraints file
│
├── backend/
│   ├── run.py                        # App entry point
│   ├── requirements.txt
│   └── app/
│       ├── __init__.py               # App factory (create_app)
│       ├── models/
│       │   ├── __init__.py
│       │   └── task.py               # SQLAlchemy model + state machine
│       ├── schemas/
│       │   ├── __init__.py
│       │   └── task_schema.py        # marshmallow input validation
│       ├── services/
│       │   ├── __init__.py
│       │   └── task_service.py       # All business logic lives here
│       └── routes/
│           ├── __init__.py
│           ├── tasks.py              # HTTP layer only — no business logic
│           └── health.py             # GET /api/health
│   └── tests/
│       ├── __init__.py
│       └── test_tasks.py             # 20+ tests: CRUD + state machine
│
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        └── App.jsx                   # Full React app — Kanban + List view
```

---

## Prerequisites

Make sure you have these installed before starting:

- Python 3.10 or higher → https://python.org
- Node.js 18 or higher → https://nodejs.org
- npm (comes with Node.js)

Check your versions:
```bash
python3 --version
node --version
npm --version
```

---

## Setup & Run

### Step 1 — Clone or download the project
```bash
git clone <your-repo-url>
cd taskflow
```

### Step 2 — Backend setup
```bash
# Navigate to backend folder
cd backend

# Create a virtual environment
python3 -m venv venv

# Activate it
source venv/bin/activate          # Mac/Linux
venv\Scripts\activate             # Windows

# Install dependencies
pip install Flask Flask-SQLAlchemy Flask-Cors marshmallow pytest pytest-flask

# Start the server
python run.py
```

You should see:
```
* Running on http://127.0.0.1:5000
```

The SQLite database file is auto-created at `backend/instance/taskflow.db` on first run.

### Step 3 — Frontend setup (open a new terminal tab)
```bash
# Navigate to frontend folder
cd taskflow/frontend

# Create Vite project scaffold in current folder
npm create vite@latest . -- --template react
# When prompted → select "Ignore files and continue"

# Install dependencies
npm install

# Start the dev server
npm run dev
```

You should see:
```
  VITE ready in Xms
  ➜  Local:   http://localhost:3000/
```

Open **http://localhost:3000** in your browser.

---

## Running Tests
```bash
# Make sure you're in the backend folder with venv active
cd backend
source venv/bin/activate

# Run all tests
pytest tests/ -v
```

Expected output:
```
tests/test_tasks.py::TestCreate::test_create_task_success         PASSED
tests/test_tasks.py::TestCreate::test_create_task_missing_title   PASSED
tests/test_tasks.py::TestStateMachine::test_cannot_go_todo_to_done PASSED
...
20 passed in 0.XXs
```

Tests use an **in-memory SQLite database** — no setup or cleanup required.

---

## API Reference

**Base URL:** `http://localhost:5000/api`

| Method | Endpoint         | Description                          |
|--------|------------------|--------------------------------------|
| GET    | /health          | Health check                         |
| GET    | /tasks           | List all tasks (supports filtering)  |
| GET    | /tasks/:id       | Get a single task by ID              |
| POST   | /tasks           | Create a new task                    |
| PATCH  | /tasks/:id       | Update task fields or status         |
| DELETE | /tasks/:id       | Delete a task                        |

### Filter tasks
```
GET /api/tasks?status=todo
GET /api/tasks?priority=high
GET /api/tasks?status=in_progress&priority=medium
```

### POST /api/tasks — Create a task
```json
{
  "title": "Write unit tests",
  "description": "Cover all edge cases",
  "priority": "high",
  "due_date": "2025-12-31"
}
```

| Field       | Required | Type   | Rules                          |
|-------------|----------|--------|--------------------------------|
| title       | Yes      | string | 1–200 characters               |
| description | No       | string | max 2000 characters            |
| priority    | No       | string | low / medium / high (default: medium) |
| due_date    | No       | string | YYYY-MM-DD, cannot be in past  |

### PATCH /api/tasks/:id — Update a task
All fields are optional. Only send what you want to change.
```json
{
  "title": "Updated title",
  "status": "in_progress",
  "priority": "low"
}
```

### Error responses
```json
{ "error": "Task 99 not found" }
{ "error": "Validation failed.", "details": { "title": ["Missing data for required field."] } }
{ "error": "Cannot transition from 'todo' to 'done'." }
```

---

## State Machine

Task status follows a strict one-way flow:
```
todo ──→ in_progress ──→ done
           ↑
           └── (can return to todo)
```

- `done` is a **terminal state** — no transitions out
- Skipping steps (e.g. `todo → done`) returns HTTP 422
- Enforced in `task.py` via `can_transition_to()` and `VALID_TRANSITIONS`

---

## Viewing the Database

The SQLite database is saved at `backend/instance/taskflow.db`.

**Option 1 — Terminal**
```bash
cd backend
sqlite3 instance/taskflow.db
SELECT * FROM tasks;
.quit
```

**Option 2 — VS Code**
Install the **SQLite Viewer** extension by Florian Klampfer, then click `taskflow.db` in the file explorer.

**Option 3 — GUI App**
Download **DB Browser for SQLite** from sqlitebrowser.org, open the `.db` file, and browse the `tasks` table visually.

---

## Key Technical Decisions

### 1. Layered Architecture
Business logic lives exclusively in `TaskService`. Routes only handle HTTP — they parse the request and delegate. This means:
- Service logic is testable without HTTP
- Routes can change (e.g. add auth) without touching business rules
- New features have a clear, predictable home

### 2. State Machine via Dictionary
Valid transitions are a simple dict in `task.py`:
```python
VALID_TRANSITIONS = {
    TaskStatus.TODO: {TaskStatus.IN_PROGRESS},
    TaskStatus.IN_PROGRESS: {TaskStatus.DONE, TaskStatus.TODO},
    TaskStatus.DONE: set(),
}
```
Easy to read, easy to extend, impossible to bypass without touching one file.

### 3. Validation at the Boundary
marshmallow schemas reject bad inputs before they reach the service layer. The service can trust its inputs are valid — no defensive checks needed inside business logic.

### 4. App Factory Pattern
`create_app()` accepts a config dict, which lets tests inject `sqlite:///:memory:` without touching production config.

### 5. SQLite for Local Dev
Zero setup. One file. The ORM abstraction means switching to PostgreSQL is a single config line change.

---

## Tradeoffs & Weaknesses

| Area | Decision | Reason |
|------|----------|--------|
| No authentication | Skipped | Not relevant to evaluation criteria. Easy to add via JWT or Flask-Login. |
| SQLite not Postgres | Used SQLite | Zero setup for assessment. Swap with one config line for production. |
| No DB migrations | Used `db.create_all()` | Sufficient for this scope. Production would use Flask-Migrate (Alembic). |
| Single-file React | `App.jsx` is one file | Kept simple for scope. Would split into `components/`, `hooks/`, `api/` in a real codebase. |
| No pagination | Returns all tasks | Acceptable for this scale. Add `limit`/`offset` query params to extend. |

---

## How to Extend

**Add a new field (e.g. `assignee`):**
1. Add column to `Task` model in `models/task.py`
2. Add field to both schemas in `schemas/task_schema.py`
3. Update `create_task` and `update_task` in `services/task_service.py`
4. Write a test

**Add a new status (e.g. `blocked`):**
1. Add `BLOCKED = "blocked"` to `TaskStatus` enum
2. Update `VALID_TRANSITIONS` to define what can enter/leave `blocked`
3. Add tests for the new transitions

**Switch to PostgreSQL:**
```python
# In app/__init__.py, replace:
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///taskflow.db"
# With:
app.config["SQLALCHEMY_DATABASE_URI"] = "postgresql://user:password@localhost/taskflow"
```
Then `pip install psycopg2-binary`.

---

## AI Usage

AI (Claude) was used to:
- Scaffold boilerplate (app factory, blueprint setup, model skeleton)
- Generate initial test cases for state machine transitions
- Draft the marshmallow schema structure

AI-generated code was reviewed and verified for:
- State machine correctness (transition table manually checked against requirements)
- Validation edge cases (empty title, past due dates, invalid enum values)
- Error response consistency across all routes
- Test independence (no test depends on another test's state)

See `claude.md` for the constraints used to guide AI generation.