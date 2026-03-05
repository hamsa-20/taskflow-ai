import logging
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError

from app.schemas import CreateTaskSchema, UpdateTaskSchema
from app.services.task_service import TaskService, TaskNotFoundError, InvalidTransitionError

tasks_bp = Blueprint("tasks", __name__)
logger = logging.getLogger(__name__)

create_schema = CreateTaskSchema()
update_schema = UpdateTaskSchema()


@tasks_bp.route("", methods=["GET"])
def list_tasks():
    status = request.args.get("status")
    priority = request.args.get("priority")
    try:
        tasks = TaskService.list_tasks(status=status, priority=priority)
        return jsonify([t.to_dict() for t in tasks]), 200
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@tasks_bp.route("/<int:task_id>", methods=["GET"])
def get_task(task_id):
    try:
        task = TaskService.get_task(task_id)
        return jsonify(task.to_dict()), 200
    except TaskNotFoundError as e:
        return jsonify({"error": str(e)}), 404


@tasks_bp.route("", methods=["POST"])
def create_task():
    body = request.get_json(silent=True)
    if body is None:
        return jsonify({"error": "Request body must be JSON."}), 400

    try:
        data = create_schema.load(body)
    except ValidationError as e:
        logger.warning(f"Validation error on create: {e.messages}")
        return jsonify({"error": "Validation failed.", "details": e.messages}), 422

    task = TaskService.create_task(
        title=data["title"],
        description=data.get("description"),
        priority=data.get("priority", "medium"),
        due_date=data.get("due_date"),
    )
    return jsonify(task.to_dict()), 201


@tasks_bp.route("/<int:task_id>", methods=["PATCH"])
def update_task(task_id):
    body = request.get_json(silent=True)
    if body is None:
        return jsonify({"error": "Request body must be JSON."}), 400

    try:
        data = update_schema.load(body)
    except ValidationError as e:
        logger.warning(f"Validation error on update task {task_id}: {e.messages}")
        return jsonify({"error": "Validation failed.", "details": e.messages}), 422

    try:
        task = TaskService.update_task(task_id, **data)
        return jsonify(task.to_dict()), 200
    except TaskNotFoundError as e:
        return jsonify({"error": str(e)}), 404
    except InvalidTransitionError as e:
        return jsonify({"error": str(e)}), 422
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@tasks_bp.route("/<int:task_id>", methods=["DELETE"])
def delete_task(task_id):
    try:
        TaskService.delete_task(task_id)
        return jsonify({"message": f"Task {task_id} deleted."}), 200
    except TaskNotFoundError as e:
        return jsonify({"error": str(e)}), 404