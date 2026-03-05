# claude.md — AI Guidance for TaskFlow

This file constrains how AI agents should generate code for this project.

## Architecture Rules (NEVER violate)

### 1. Layered Architecture
- **Routes** (`app/routes/`) — HTTP only. Parse requests, call services, return responses.
- **Services** (`app/services/`) — All business logic lives here. No Flask imports.
- **Models** (`app/models/`) — DB schema and domain methods only.
- **Schemas** (`app/schemas/`) — Input validation only. Uses marshmallow.

**NEVER put business logic in routes. NEVER put HTTP logic in services.**

### 2. State Machine (CRITICAL)
Task status must follow this exact transition graph:
todo → in_progress → done
in_progress can return to todo
done is a terminal state — no transitions out

Any code that changes task status MUST call `task.can_transition_to(new_status)` before applying.

### 3. Validation
- All external inputs MUST be validated through marshmallow schemas before reaching services.
- Routes return HTTP 422 for validation errors.
- Never trust raw `request.json` in a service method.

### 4. Error Handling
- Use custom exceptions (TaskNotFoundError, InvalidTransitionError).
- Routes catch service exceptions and map them to HTTP status codes.
- All errors must be logged.

## What AI Should NOT Do
- Do not add new columns without a migration strategy.
- Do not use raw SQL — use SQLAlchemy ORM only.
- Do not skip validation for any API call.
- Do not introduce new dependencies without updating requirements.txt.