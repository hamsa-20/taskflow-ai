# prompting-rules.md — How I Prompted AI for This Project

This file documents the actual prompting strategies used when generating
code with Claude for TaskFlow. It explains what worked, what didn't, and
what constraints were necessary to get correct output.

---

## Core Prompting Strategy

### Always Provide Context First
Before asking Claude to write any code, I provided:
- The layer it was working in (route / service / model / schema)
- The rule that layer must follow ("no business logic in routes")
- An example of an existing file in that layer to match the pattern

**Example prompt structure:**
> "You are working on the service layer of a Flask app.
> The service layer must contain all business logic and must not import Flask.
> Here is an existing service method for reference: [paste example].
> Now write a method that deletes a task by ID and raises TaskNotFoundError if missing."

---

## What Claude Got Wrong Without Constraints

### Problem 1 — Logic in routes
Without explicit instruction, Claude put validation and business logic
directly in route handlers. Fixed by:
- Adding the rule to `claude.md`
- Always specifying "this is a route, it must only parse and delegate"

### Problem 2 — Bypassing the state machine
Claude generated code that assigned `task.status = new_status` directly
without calling `can_transition_to()` first. Fixed by:
- Explicitly stating in every status-related prompt:
  "You must call task.can_transition_to() before any status assignment"
- Adding this as a hard rule in `claude.md`

### Problem 3 — Generic exception handling
Claude defaulted to `except Exception as e` everywhere. Fixed by:
- Specifying custom exceptions in the prompt:
  "Raise TaskNotFoundError for missing tasks, InvalidTransitionError for
  bad state transitions. Never catch generic Exception."

### Problem 4 — Tests with shared state
Initial AI-generated tests used a shared database fixture and depended
on test execution order. Fixed by:
- Specifying: "Each test must use a fresh in-memory database and be
  independently runnable with no dependency on other tests"

---

## Prompts That Worked Well

**For service methods:**
> "Write a static method for TaskService that updates a task.
> It must: fetch via get_task (raises TaskNotFoundError if missing),
> validate status transitions via can_transition_to(), raise
> InvalidTransitionError with a descriptive message if invalid,
> log all state changes with logger.info, commit to db at the end."

**For schemas:**
> "Write a marshmallow schema for creating a task.
> Title is required, 1-200 chars. Priority must be one of low/medium/high,
> default medium. Due date is optional but cannot be in the past —
> add a validates_schema method for that check."

**For tests:**
> "Write pytest tests for the state machine. Cover:
> every valid transition, every invalid transition, the terminal done state,
> and the edge case where status sent is the same as current status.
> Use a fresh in-memory SQLite db per test via the app fixture."

---

## How I Verified AI Output

For every file Claude generated, I checked:

1. **State machine** — manually traced every transition path
2. **Error handling** — confirmed custom exceptions were raised, not generic ones
3. **Layer boundaries** — confirmed no Flask imports in services, no logic in routes
4. **Test independence** — ran tests individually to confirm no shared state
5. **Schema edge cases** — tested empty string, 201-char title, past date manually