import pytest
from app import create_app, db as _db


@pytest.fixture
def app():
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
    })
    with app.app_context():
        _db.create_all()
        yield app
        _db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def create_task(client, title="Test Task", priority="medium", description=None, due_date=None):
    payload = {"title": title, "priority": priority}
    if description:
        payload["description"] = description
    if due_date:
        payload["due_date"] = due_date
    return client.post("/api/tasks", json=payload)


class TestCreate:
    def test_create_task_success(self, client):
        res = create_task(client, title="Write tests")
        assert res.status_code == 201
        data = res.get_json()
        assert data["title"] == "Write tests"
        assert data["status"] == "todo"
        assert data["priority"] == "medium"

    def test_create_task_with_all_fields(self, client):
        res = create_task(client, title="Deploy", priority="high",
                          description="Push to prod", due_date="2099-12-31")
        assert res.status_code == 201

    def test_create_task_missing_title(self, client):
        res = client.post("/api/tasks", json={"priority": "low"})
        assert res.status_code == 422

    def test_create_task_empty_title(self, client):
        res = client.post("/api/tasks", json={"title": ""})
        assert res.status_code == 422

    def test_create_task_title_too_long(self, client):
        res = client.post("/api/tasks", json={"title": "x" * 201})
        assert res.status_code == 422

    def test_create_task_invalid_priority(self, client):
        res = client.post("/api/tasks", json={"title": "Test", "priority": "urgent"})
        assert res.status_code == 422

    def test_create_task_past_due_date(self, client):
        res = create_task(client, title="Overdue", due_date="2000-01-01")
        assert res.status_code == 422

    def test_create_no_json_body(self, client):
        res = client.post("/api/tasks", data="not json", content_type="text/plain")
        assert res.status_code == 400


class TestRead:
    def test_list_empty(self, client):
        res = client.get("/api/tasks")
        assert res.status_code == 200
        assert res.get_json() == []

    def test_list_tasks(self, client):
        create_task(client, "Task A")
        create_task(client, "Task B")
        res = client.get("/api/tasks")
        assert len(res.get_json()) == 2

    def test_get_task_by_id(self, client):
        created = create_task(client, "Specific Task").get_json()
        res = client.get(f"/api/tasks/{created['id']}")
        assert res.status_code == 200
        assert res.get_json()["title"] == "Specific Task"

    def test_get_task_not_found(self, client):
        res = client.get("/api/tasks/9999")
        assert res.status_code == 404

    def test_filter_by_status(self, client):
        create_task(client, "T1")
        t2 = create_task(client, "T2").get_json()
        client.patch(f"/api/tasks/{t2['id']}", json={"status": "in_progress"})
        res = client.get("/api/tasks?status=in_progress")
        assert len(res.get_json()) == 1

    def test_filter_by_priority(self, client):
        create_task(client, "Low task", priority="low")
        create_task(client, "High task", priority="high")
        res = client.get("/api/tasks?priority=high")
        assert len(res.get_json()) == 1


class TestUpdate:
    def test_update_title(self, client):
        task = create_task(client, "Old Title").get_json()
        res = client.patch(f"/api/tasks/{task['id']}", json={"title": "New Title"})
        assert res.status_code == 200
        assert res.get_json()["title"] == "New Title"

    def test_update_not_found(self, client):
        res = client.patch("/api/tasks/9999", json={"title": "x"})
        assert res.status_code == 404


class TestDelete:
    def test_delete_task(self, client):
        task = create_task(client, "To delete").get_json()
        res = client.delete(f"/api/tasks/{task['id']}")
        assert res.status_code == 200
        assert client.get(f"/api/tasks/{task['id']}").status_code == 404

    def test_delete_not_found(self, client):
        res = client.delete("/api/tasks/9999")
        assert res.status_code == 404


class TestStateMachine:
    def test_todo_to_in_progress(self, client):
        task = create_task(client).get_json()
        res = client.patch(f"/api/tasks/{task['id']}", json={"status": "in_progress"})
        assert res.status_code == 200
        assert res.get_json()["status"] == "in_progress"

    def test_in_progress_to_done(self, client):
        task = create_task(client).get_json()
        client.patch(f"/api/tasks/{task['id']}", json={"status": "in_progress"})
        res = client.patch(f"/api/tasks/{task['id']}", json={"status": "done"})
        assert res.status_code == 200
        assert res.get_json()["status"] == "done"

    def test_in_progress_back_to_todo(self, client):
        task = create_task(client).get_json()
        client.patch(f"/api/tasks/{task['id']}", json={"status": "in_progress"})
        res = client.patch(f"/api/tasks/{task['id']}", json={"status": "todo"})
        assert res.status_code == 200

    def test_cannot_go_todo_to_done(self, client):
        task = create_task(client).get_json()
        res = client.patch(f"/api/tasks/{task['id']}", json={"status": "done"})
        assert res.status_code == 422
        assert "transition" in res.get_json()["error"].lower()

    def test_cannot_leave_done_state(self, client):
        task = create_task(client).get_json()
        client.patch(f"/api/tasks/{task['id']}", json={"status": "in_progress"})
        client.patch(f"/api/tasks/{task['id']}", json={"status": "done"})
        res = client.patch(f"/api/tasks/{task['id']}", json={"status": "todo"})
        assert res.status_code == 422

    def test_same_status_no_error(self, client):
        task = create_task(client).get_json()
        res = client.patch(f"/api/tasks/{task['id']}", json={"status": "todo"})
        assert res.status_code == 200


class TestHealth:
    def test_health_check(self, client):
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.get_json()["status"] == "ok"