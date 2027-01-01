import type { Task, TaskPreference } from "../types/dump";

interface TaskItemProps {
  task: Task;
  onToggle: (taskId: string) => void;
  onDelete?: (taskId: string) => void;
  onUpdatePreference?: (taskId: string, preference: TaskPreference) => void;
  readOnly?: boolean;
}

const PREF_LABELS: Record<TaskPreference, string> = {
  next: "Next",
  soon: "Soon",
  later: "Later",
  someday: "Someday",
};

const PREFERENCE_OPTIONS: TaskPreference[] = ["next", "soon", "later", "someday"];

export default function TaskItem({
  task,
  onToggle,
  onDelete,
  onUpdatePreference,
  readOnly = false,
}: TaskItemProps) {
  return (
    <div className={`task-item ${task.completed ? "task-item--completed" : ""}`}>
      <label className="task-checkbox-label">
        <input
          type="checkbox"
          checked={task.completed}
          onChange={() => !readOnly && onToggle(task.id)}
          disabled={readOnly}
          className="task-checkbox"
          aria-label={`Mark "${task.text}" as ${task.completed ? "incomplete" : "complete"}`}
        />
        <span className="task-custom-checkbox" aria-hidden="true">
          {task.completed ? "✓" : ""}
        </span>
      </label>

      <div className="task-content">
        <span className="task-text">{task.text}</span>
        {!readOnly && onUpdatePreference ? (
          <select
            value={task.preference}
            onChange={(e) =>
              onUpdatePreference(task.id, e.target.value as TaskPreference)
            }
            className={`task-pref-select task-badge task-badge--${task.preference}`}
            aria-label={`Preference for "${task.text}"`}
          >
            {PREFERENCE_OPTIONS.map((pref) => (
              <option key={pref} value={pref}>
                {PREF_LABELS[pref]}
              </option>
            ))}
          </select>
        ) : (
          <span className={`task-badge task-badge--${task.preference}`}>
            {PREF_LABELS[task.preference]}
          </span>
        )}
      </div>

      {!readOnly && onDelete && (
        <button
          type="button"
          onClick={() => onDelete(task.id)}
          className="task-delete-btn"
          title="Delete task"
          aria-label="Delete task"
        >
          ✕
        </button>
      )}
    </div>
  );
}
