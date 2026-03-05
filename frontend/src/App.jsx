import { useState, useEffect, useCallback } from "react";

const API_BASE = "http://localhost:5000/api";

const api = {
  async request(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) throw { status: res.status, ...data };
    return data;
  },
  getTasks: (params = {}) => {
    const q = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v))
    );
    return api.request(`/tasks${q.toString() ? "?" + q : ""}`);
  },
  createTask: (body) =>
    api.request("/tasks", { method: "POST", body: JSON.stringify(body) }),
  updateTask: (id, body) =>
    api.request(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteTask: (id) => api.request(`/tasks/${id}`, { method: "DELETE" }),
};

const STATUS_CONFIG = {
  todo:        { label: "To Do",       color: "#94a3b8", bg: "#1e293b", dot: "#64748b" },
  in_progress: { label: "In Progress", color: "#38bdf8", bg: "#0c2a3f", dot: "#0ea5e9" },
  done:        { label: "Done",        color: "#4ade80", bg: "#0a2a1a", dot: "#22c55e" },
};

const PRIORITY_CONFIG = {
  low:    { label: "Low",    color: "#64748b", icon: "↓" },
  medium: { label: "Medium", color: "#f59e0b", icon: "→" },
  high:   { label: "High",   color: "#ef4444", icon: "↑" },
};

const NEXT_STATUS = { todo: "in_progress", in_progress: "done", done: null };
const STATUS_ORDER = ["todo", "in_progress", "done"];

function formatDate(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function isOverdue(due_date, status) {
  if (!due_date || status === "done") return false;
  return new Date(due_date) < new Date(new Date().toDateString());
}

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ toasts }) {
  return (
    <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 1000,
                  display: "flex", flexDirection: "column", gap: 8 }}>
      {toasts.map((t) => (
        <div key={t.id} style={{
          background: t.type === "error" ? "#3f1212" : "#0f2a1a",
          border: `1px solid ${t.type === "error" ? "#ef4444" : "#22c55e"}`,
          color: t.type === "error" ? "#fca5a5" : "#86efac",
          padding: "10px 16px", borderRadius: 8, fontSize: 13,
          fontFamily: "inherit", animation: "slideIn 0.2s ease", maxWidth: 320,
        }}>
          {t.message}
        </div>
      ))}
    </div>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────────────
function Badge({ label, color, bg }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center",
      padding: "2px 8px", borderRadius: 999,
      fontSize: 11, fontWeight: 600, letterSpacing: "0.05em",
      color, background: bg, border: `1px solid ${color}33`,
    }}>
      {label}
    </span>
  );
}

// ── TaskCard ──────────────────────────────────────────────────────────────────
function TaskCard({ task, onUpdate, onDelete, onEdit }) {
  const [advancing, setAdvancing] = useState(false);
  const status = STATUS_CONFIG[task.status];
  const priority = PRIORITY_CONFIG[task.priority];
  const overdue = isOverdue(task.due_date, task.status);
  const nextStatus = NEXT_STATUS[task.status];

  const handleAdvance = async () => {
    if (!nextStatus) return;
    setAdvancing(true);
    await onUpdate(task.id, { status: nextStatus });
    setAdvancing(false);
  };

  return (
    <div
      style={{
        background: "#111827", border: "1px solid #1f2937",
        borderLeft: `3px solid ${status.color}`, borderRadius: 10,
        padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10,
        transition: "box-shadow 0.2s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.boxShadow = `0 0 0 1px ${status.color}33`)}
      onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "none")}
    >
      <div style={{ display: "flex", alignItems: "flex-start",
                    justifyContent: "space-between", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={{
            color: task.status === "done" ? "#6b7280" : "#f1f5f9",
            fontWeight: 600, fontSize: 14,
            textDecoration: task.status === "done" ? "line-through" : "none",
            lineHeight: 1.4,
          }}>
            {task.title}
          </div>
          {task.description && (
            <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4, lineHeight: 1.5 }}>
              {task.description}
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          <button onClick={() => onEdit(task)} style={iconBtn} title="Edit">✏️</button>
          <button onClick={() => onDelete(task.id)}
                  style={{ ...iconBtn, color: "#ef4444" }} title="Delete">✕</button>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <Badge label={status.label} color={status.color} bg={status.bg} />
        <span style={{ color: priority.color, fontSize: 11, fontWeight: 600 }}>
          {priority.icon} {priority.label}
        </span>
        {task.due_date && (
          <span style={{ fontSize: 11, color: overdue ? "#ef4444" : "#64748b", marginLeft: "auto" }}>
            {overdue ? "⚠ " : "📅 "}{formatDate(task.due_date)}
          </span>
        )}
      </div>

      {nextStatus && (
        <button onClick={handleAdvance} disabled={advancing} style={{
          background: status.bg, border: `1px solid ${status.color}55`,
          color: status.color, borderRadius: 6, padding: "5px 10px",
          fontSize: 11, fontWeight: 600, cursor: "pointer",
          alignSelf: "flex-start", fontFamily: "inherit",
          opacity: advancing ? 0.5 : 1,
        }}>
          {advancing ? "Moving…" : `→ Mark as ${STATUS_CONFIG[nextStatus].label}`}
        </button>
      )}
    </div>
  );
}

const iconBtn = {
  background: "transparent", border: "none", color: "#6b7280",
  cursor: "pointer", padding: "2px 4px", borderRadius: 4,
  fontSize: 13, lineHeight: 1, fontFamily: "inherit",
};

// ── TaskModal ─────────────────────────────────────────────────────────────────
function TaskModal({ task, onClose, onSave }) {
  const isEdit = !!task?.id;
  const [form, setForm] = useState({
    title: task?.title || "",
    description: task?.description || "",
    priority: task?.priority || "medium",
    due_date: task?.due_date || "",
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const handleSubmit = async () => {
    if (!form.title.trim()) { setError("Title is required."); return; }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        priority: form.priority,
        due_date: form.due_date || undefined,
      });
      onClose();
    } catch (e) {
      setError(e.error || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "#00000099",
               display: "flex", alignItems: "center", justifyContent: "center",
               zIndex: 500, padding: 16 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        background: "#0f172a", border: "1px solid #1f2937", borderRadius: 14,
        width: "100%", maxWidth: 480, padding: 24,
        display: "flex", flexDirection: "column", gap: 16,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, color: "#f1f5f9", fontSize: 18, fontWeight: 700 }}>
            {isEdit ? "Edit Task" : "New Task"}
          </h2>
          <button onClick={onClose} style={{ ...iconBtn, fontSize: 18 }}>✕</button>
        </div>

        {error && (
          <div style={{ background: "#3f1212", border: "1px solid #ef4444",
                        color: "#fca5a5", borderRadius: 6, padding: "8px 12px", fontSize: 13 }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={labelStyle}>
            Title *
            <input value={form.title} onChange={(e) => set("title", e.target.value)}
              placeholder="What needs to be done?" style={inputStyle} maxLength={200} autoFocus />
          </label>

          <label style={labelStyle}>
            Description
            <textarea value={form.description} onChange={(e) => set("description", e.target.value)}
              placeholder="Add details (optional)"
              style={{ ...inputStyle, resize: "vertical", minHeight: 72 }} maxLength={2000} />
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <label style={labelStyle}>
              Priority
              <select value={form.priority} onChange={(e) => set("priority", e.target.value)}
                style={inputStyle}>
                <option value="low">↓ Low</option>
                <option value="medium">→ Medium</option>
                <option value="high">↑ High</option>
              </select>
            </label>
            <label style={labelStyle}>
              Due Date
              <input type="date" value={form.due_date}
                onChange={(e) => set("due_date", e.target.value)}
                min={new Date().toISOString().split("T")[0]} style={inputStyle} />
            </label>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button onClick={onClose} style={{
            background: "transparent", border: "1px solid #374151",
            color: "#9ca3af", borderRadius: 8, padding: "8px 16px",
            cursor: "pointer", fontFamily: "inherit", fontSize: 13,
          }}>Cancel</button>
          <button onClick={handleSubmit} disabled={saving} style={{
            background: "#2563eb", border: "none", color: "#fff",
            borderRadius: 8, padding: "8px 20px", cursor: "pointer",
            fontFamily: "inherit", fontSize: 13, fontWeight: 600,
            opacity: saving ? 0.6 : 1,
          }}>
            {saving ? "Saving…" : isEdit ? "Save Changes" : "Create Task"}
          </button>
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  display: "flex", flexDirection: "column", gap: 5,
  color: "#94a3b8", fontSize: 12, fontWeight: 600, letterSpacing: "0.04em",
};

const inputStyle = {
  background: "#1e293b", border: "1px solid #334155",
  color: "#f1f5f9", borderRadius: 7, padding: "9px 12px",
  fontSize: 14, fontFamily: "inherit", outline: "none", colorScheme: "dark",
};

// ── KanbanColumn ──────────────────────────────────────────────────────────────
function KanbanColumn({ status, tasks, onUpdate, onDelete, onEdit }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <div style={{ flex: 1, minWidth: 280, maxWidth: 400,
                  display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 0", borderBottom: `2px solid ${cfg.color}44` }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%",
                       background: cfg.dot, flexShrink: 0 }} />
        <span style={{ color: cfg.color, fontWeight: 700, fontSize: 13,
                       letterSpacing: "0.06em", textTransform: "uppercase" }}>
          {cfg.label}
        </span>
        <span style={{ marginLeft: "auto", background: cfg.bg, color: cfg.color,
                       borderRadius: 999, padding: "1px 8px", fontSize: 11, fontWeight: 700,
                       border: `1px solid ${cfg.color}44` }}>
          {tasks.length}
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {tasks.length === 0 && (
          <div style={{ border: "1px dashed #1f2937", borderRadius: 10,
                        padding: "24px 16px", textAlign: "center",
                        color: "#374151", fontSize: 12 }}>
            No tasks here
          </div>
        )}
        {tasks.map((t) => (
          <TaskCard key={t.id} task={t}
            onUpdate={onUpdate} onDelete={onDelete} onEdit={onEdit} />
        ))}
      </div>
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [filterPriority, setFilterPriority] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("kanban");

  const toast = useCallback((message, type = "success") => {
    const id = Date.now();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const loadTasks = useCallback(async () => {
    try {
      const data = await api.getTasks({ priority: filterPriority });
      setTasks(data);
    } catch {
      toast("Failed to load tasks", "error");
    } finally {
      setLoading(false);
    }
  }, [filterPriority, toast]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const handleCreate = async (payload) => {
    const task = await api.createTask(payload);
    setTasks((t) => [task, ...t]);
    toast("Task created ✓");
  };

  const handleUpdate = async (id, payload) => {
    try {
      const updated = await api.updateTask(id, payload);
      setTasks((t) => t.map((x) => (x.id === id ? updated : x)));
      if (payload.status) toast(`Moved to ${STATUS_CONFIG[payload.status].label} ✓`);
      return updated;
    } catch (e) {
      toast(e.error || "Update failed", "error");
      throw e;
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this task?")) return;
    try {
      await api.deleteTask(id);
      setTasks((t) => t.filter((x) => x.id !== id));
      toast("Task deleted");
    } catch {
      toast("Delete failed", "error");
    }
  };

  const handleSave = async (payload) => {
    if (modal?.task?.id) {
      await handleUpdate(modal.task.id, payload);
      toast("Task updated ✓");
    } else {
      await handleCreate(payload);
    }
  };

  const filtered = tasks.filter((t) =>
    search ? t.title.toLowerCase().includes(search.toLowerCase()) : true
  );

  const byStatus = STATUS_ORDER.reduce((acc, s) => {
    acc[s] = filtered.filter((t) => t.status === s);
    return acc;
  }, {});

  const stats = {
    total: tasks.length,
    done: tasks.filter((t) => t.status === "done").length,
    overdue: tasks.filter((t) => isOverdue(t.due_date, t.status)).length,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#030712",
                  fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif", color: "#f1f5f9" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: #0f172a; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
        input:focus, textarea:focus, select:focus {
          border-color: #2563eb !important;
          box-shadow: 0 0 0 2px #2563eb33;
        }
        @keyframes slideIn {
          from { transform: translateX(20px); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      {/* Header */}
      <header style={{
        borderBottom: "1px solid #111827", padding: "16px 24px",
        display: "flex", alignItems: "center", gap: 16,
        background: "#0a0f1e", position: "sticky", top: 0, zIndex: 100,
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 20 }}>⬡</span>
            <span style={{ fontWeight: 800, fontSize: 18, letterSpacing: "-0.02em" }}>TaskFlow</span>
          </div>
          <div style={{ color: "#475569", fontSize: 11, marginTop: 1 }}>
            {stats.total} tasks · {stats.done} done
            {stats.overdue > 0 ? ` · ${stats.overdue} overdue` : ""}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ flex: 1, maxWidth: 200, height: 4, background: "#1e293b",
                      borderRadius: 99, overflow: "hidden" }}>
          <div style={{
            height: "100%", background: "#22c55e",
            width: stats.total ? `${(stats.done / stats.total) * 100}%` : "0%",
            borderRadius: 99, transition: "width 0.4s ease",
          }} />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: "auto" }}>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks…"
            style={{ ...inputStyle, width: 180, fontSize: 13, padding: "7px 12px" }} />

          <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}
            style={{ ...inputStyle, fontSize: 13, padding: "7px 10px", cursor: "pointer" }}>
            <option value="">All priorities</option>
            <option value="high">↑ High</option>
            <option value="medium">→ Medium</option>
            <option value="low">↓ Low</option>
          </select>

          <div style={{ display: "flex", background: "#111827",
                        border: "1px solid #1f2937", borderRadius: 7, overflow: "hidden" }}>
            {["kanban", "list"].map((v) => (
              <button key={v} onClick={() => setView(v)} style={{
                background: view === v ? "#1e293b" : "transparent",
                border: "none", color: view === v ? "#f1f5f9" : "#6b7280",
                padding: "6px 12px", cursor: "pointer", fontFamily: "inherit",
                fontSize: 12, fontWeight: 600,
              }}>
                {v === "kanban" ? "⊞ Kanban" : "☰ List"}
              </button>
            ))}
          </div>

          <button onClick={() => setModal({})} style={{
            background: "#2563eb", border: "none", color: "#fff",
            borderRadius: 8, padding: "8px 16px", cursor: "pointer",
            fontFamily: "inherit", fontSize: 13, fontWeight: 700,
          }}>
            + New Task
          </button>
        </div>
      </header>

      {/* Content */}
      <main style={{ padding: "24px" }}>
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
            <div style={{
              width: 32, height: 32, border: "3px solid #1e293b",
              borderTopColor: "#2563eb", borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }} />
          </div>
        ) : view === "kanban" ? (
          <div style={{ display: "flex", gap: 20, alignItems: "flex-start",
                        overflowX: "auto", paddingBottom: 24 }}>
            {STATUS_ORDER.map((s) => (
              <KanbanColumn key={s} status={s} tasks={byStatus[s]}
                onUpdate={handleUpdate} onDelete={handleDelete}
                onEdit={(task) => setModal({ task })} />
            ))}
          </div>
        ) : (
          <div style={{ maxWidth: 760, margin: "0 auto",
                        display: "flex", flexDirection: "column", gap: 8 }}>
            {filtered.length === 0 && (
              <div style={{ textAlign: "center", color: "#374151", padding: 60, fontSize: 14 }}>
                No tasks found. Create one to get started!
              </div>
            )}
            {filtered.map((t) => (
              <TaskCard key={t.id} task={t}
                onUpdate={handleUpdate} onDelete={handleDelete}
                onEdit={(task) => setModal({ task })} />
            ))}
          </div>
        )}
      </main>

      {modal !== null && (
        <TaskModal task={modal.task} onClose={() => setModal(null)} onSave={handleSave} />
      )}
      <Toast toasts={toasts} />
    </div>
  );
}