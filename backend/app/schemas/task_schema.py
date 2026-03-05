from marshmallow import Schema, fields, validate, ValidationError, validates_schema
from app.models.task import TaskStatus, TaskPriority
from datetime import date


class CreateTaskSchema(Schema):
    title = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=200, error="Title must be 1–200 characters."),
    )
    description = fields.Str(load_default=None, validate=validate.Length(max=2000))
    priority = fields.Str(
        load_default=TaskPriority.MEDIUM.value,
        validate=validate.OneOf(
            [p.value for p in TaskPriority],
            error="Priority must be low, medium, or high.",
        ),
    )
    due_date = fields.Date(load_default=None, format="%Y-%m-%d")

    @validates_schema
    def validate_due_date_not_past(self, data, **kwargs):
        due = data.get("due_date")
        if due and due < date.today():
            raise ValidationError({"due_date": ["Due date cannot be in the past."]})


class UpdateTaskSchema(Schema):
    title = fields.Str(
        load_default=None,
        validate=validate.Length(min=1, max=200, error="Title must be 1–200 characters."),
    )
    description = fields.Str(load_default=None, validate=validate.Length(max=2000))
    status = fields.Str(
        load_default=None,
        validate=validate.OneOf(
            [s.value for s in TaskStatus],
            error="Status must be todo, in_progress, or done.",
        ),
    )
    priority = fields.Str(
        load_default=None,
        validate=validate.OneOf(
            [p.value for p in TaskPriority],
            error="Priority must be low, medium, or high.",
        ),
    )
    due_date = fields.Date(load_default=None, format="%Y-%m-%d")