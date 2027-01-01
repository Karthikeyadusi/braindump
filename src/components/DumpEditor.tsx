import { useState } from "react";
import { sortTasks, type Dump, type Task, type TaskPreference } from "../types/dump";
import { generateId } from "../hooks/useDumps";

interface DumpEditorProps {
  dump: Dump;
  onSave: (updatedDump: Dump) => void;
  onCancel: () => void;
}

const PREFERENCES: Array<{ value: TaskPreference; label: string }> = [
  { value: "next", label: "Next" },
  { value: "soon", label: "Soon" },
  { value: "later", label: "Later" },
  { value: "someday", label: "Someday" },
];

export default function DumpEditor({
  dump,
  onSave,
  onCancel,
}: DumpEditorProps) {
  const [title, setTitle] = useState(dump.title);
  const [content, setContent] = useState(dump.content);
  const [tasks, setTasks] = useState<Task[]>(dump.tasks);
  const sortedTasks = sortTasks(tasks);

  const handleAddTask = () => {
    const now = Date.now();
    const newTask: Task = {
      id: generateId(),
      text: "",
      completed: false,
      preference: "next",
      createdAt: now,
      updatedAt: now,
    };
    setTasks((prev) => [...prev, newTask]);
  };

  const handleUpdateTaskText = (id: string, text: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, text, updatedAt: Date.now() } : t))
    );
  };

  const handleUpdateTaskPref = (id: string, preference: TaskPreference) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, preference, updatedAt: Date.now() } : t
      )
    );
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, completed: !t.completed, updatedAt: Date.now() } : t
      )
    );
  };

  const handleRemoveTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSave = () => {
    const validTasks = tasks.filter((t) => t.text.trim().length > 0);
    onSave({
      ...dump,
      title: title.trim() || dump.title,
      content,
      tasks: validTasks,
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="dump-editor">
      <div className="viewer-nav">
        <button
          type="button"
          onClick={onCancel}
          className="viewer-back-btn"
          aria-label="Cancel editing"
        >
          ← Cancel
        </button>
      </div>

      <div className="form-group mb-4">
        <label htmlFor="edit-title" className="form-label">
          Title
        </label>
        <input
          id="edit-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="title-input"
          placeholder="Dump title..."
        />
      </div>

      <div className="form-group mb-6">
        <label htmlFor="edit-content" className="form-label">
          Thoughts
        </label>
        <textarea
          id="edit-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={10}
          className="dump-textarea"
          placeholder="What's on your mind?"
        />
      </div>

      <div className="dialog-tasks-section mb-6">
        <div className="dialog-tasks-header">
          <span className="section-label">Tasks</span>
          <button
            type="button"
            onClick={handleAddTask}
            className="add-task-btn"
          >
            + Add task
          </button>
        </div>

        {tasks.length === 0 ? (
          <p className="no-tasks-hint">No tasks attached to this dump.</p>
        ) : (
          <div className="task-drafts-list">
            {sortedTasks.map((task) => (
              <div key={task.id} className="task-draft-card">
                <div className="task-draft-top">
                  <label className="task-checkbox-label">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => handleToggleTask(task.id)}
                      className="task-checkbox"
                    />
                    <span className="task-custom-checkbox" aria-hidden="true">
                      {task.completed ? "✓" : ""}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={task.text}
                    onChange={(e) =>
                      handleUpdateTaskText(task.id, e.target.value)
                    }
                    placeholder="Task description..."
                    className="task-draft-input"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveTask(task.id)}
                    className="task-draft-remove"
                    title="Remove task"
                  >
                    Remove
                  </button>
                </div>

                <div className="task-draft-pref">
                  <span className="pref-label">Preference:</span>
                  <div className="pref-options">
                    {PREFERENCES.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => handleUpdateTaskPref(task.id, p.value)}
                        className={`pref-btn pref-btn--${p.value} ${
                          task.preference === p.value
                            ? "pref-btn--active"
                            : ""
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="editor-footer-actions">
        <button
          type="button"
          onClick={onCancel}
          className="dialog-btn dialog-btn--secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="dialog-btn dialog-btn--primary"
        >
          Save changes
        </button>
      </div>
    </div>
  );
}
