# agents.md — Agent Workflow Guide

This file describes how AI agents should approach tasks in this codebase.

## How to Work on This Project

### Before Writing Any Code
1. Read `claude.md` to understand architectural boundaries
2. Identify which layer the task belongs to: route / service / model / schema
3. If adding a feature, write the test first, then the implementation

### When Adding a New Endpoint
1. Define the schema in `app/schemas/` first
2. Write the service method in `app/services/task_service.py`
3. Wire the route in `app/routes/` — HTTP only, no logic
4. Add tests in `tests/test_tasks.py`
5. Update README API Reference section

### When Modifying the State Machine
1. Only touch `VALID_TRANSITIONS` in `app/models/task.py`
2. Never set `task.status` directly — always go through `update_task` in the service
3. Add tests for every new valid AND invalid transition

### When Generating Tests
- Use `sqlite:///:memory:` — never the real database
- Each test must be independently runnable
- Test the unhappy path (invalid input, wrong state) as much as the happy path
- Never assert on hardcoded IDs

### Checklist Before Finishing Any Task
- [ ] Business logic is in service, not route
- [ ] Input validated via marshmallow schema
- [ ] Custom exception raised (not generic Exception)
- [ ] Logger call added for errors and state changes
- [ ] At least one test written
- [ ] requirements.txt updated if new package added