import logging
from typing import Optional
from datetime import date

from app import db
from app.models.task import Task, TaskStatus, TaskPriority

logger = logging.getLogger(__name__)


class TaskNotFoundError(Exception):
    pass


class InvalidTransitionError(Exception):
    pass


class TaskService:
    @staticmethod
    def list_tasks(status: Optional[str] = None, priority: Optional[str] = None) -> list[Task]:
        query = Task.query
        if status:
            query = query.filter_by(status=TaskStatus(status))
        if priority:
            query = query.filter_by(priority=TaskPriority(priority))
        tasks = query.order_by(Task.created_at.desc()).all()
        logger.info(f"Listed {len(tasks)} tasks (status={status}, priority={priority})")
        return tasks

    @staticmethod
    def get_task(task_id: int) -> Task:
        task = Task.query.get(task_id)
        if not task:
            logger.warning(f"Task {task_id} not found")
            raise TaskNotFoundError(f"Task {task_id} not found")
        return task

    @staticmethod
    def create_task(
        title: str,
        description: Optional[str] = None,
        priority: str = TaskPriority.MEDIUM.value,
        due_date: Optional[date] = None,
    ) -> Task:
        task = Task(
            title=title,
            description=description,
            status=TaskStatus.TODO,
            priority=TaskPriority(priority),
            due_date=due_date,
        )
        db.session.add(task)
        db.session.commit()
        logger.info(f"Created task id={task.id} title={task.title!r}")
        return task

    @staticmethod
    def update_task(
        task_id: int,
        title: Optional[str] = None,
        description: Optional[str] = None,
        status: Optional[str] = None,
        priority: Optional[str] = None,
        due_date: Optional[date] = None,
    ) -> Task:
        task = TaskService.get_task(task_id)

        if title is not None:
            task.title = title
        if description is not None:
            task.description = description
        if priority is not None:
            task.priority = TaskPriority(priority)
        if due_date is not None:
            task.due_date = due_date

        if status is not None:
            new_status = TaskStatus(status)
            if new_status != task.status:
                if not task.can_transition_to(new_status):
                    msg = (
                        f"Cannot transition from '{task.status.value}' to '{new_status.value}'. "
                        f"Task status can only move: todo → in_progress → done."
                    )
                    logger.warning(f"Invalid transition attempt on task {task_id}: {msg}")
                    raise InvalidTransitionError(msg)
                task.status = new_status
                logger.info(f"Task {task_id} transitioned to {new_status.value}")

        db.session.commit()
        return task

    @staticmethod
    def delete_task(task_id: int) -> None:
        task = TaskService.get_task(task_id)
        db.session.delete(task)
        db.session.commit()
        logger.info(f"Deleted task id={task_id}")