import { useState } from "react";
import { sortTasks, type Dump, type TaskPreference } from "../types/dump";
import { formatFullDumpDate } from "../utils/date";
import TaskItem from "./TaskItem";

interface DumpViewerProps {
  dump: Dump;
  onBack: () => void;
  onEdit: () => void;
  onDeleteRequest: () => void;
  onToggleTask: (taskId: string) => void;
  onUpdatePreference: (taskId: string, preference: TaskPreference) => void;
  onAddTask: (taskData: { text: string; preference: TaskPreference }) => void;
  onDeleteTask: (taskId: string) => void;
  todayWinTexts: string[];
  onLogWin: (text: string) => Promise<boolean>;
}

const PREFERENCES: Array<{ value: TaskPreference; label: string }> = [
  { value: "next", label: "Next" },
  { value: "soon", label: "Soon" },
  { value: "later", label: "Later" },
  { value: "someday", label: "Someday" },
];

export default function DumpViewer({
  dump,
  onBack,
  onEdit,
  onDeleteRequest,
  onToggleTask,
  onUpdatePreference,
  onAddTask,
  onDeleteTask,
  todayWinTexts,
  onLogWin,
}: DumpViewerProps) {
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskText, setNewTaskText] = useState("");
  const [newTaskPref, setNewTaskPref] = useState<TaskPreference>("next");

  const { date, time } = formatFullDumpDate(dump.createdAt);
  const sortedTasks = sortTasks(dump.tasks);

  const handleSaveInlineTask = () => {
    if (!newTaskText.trim()) {
      setIsAddingTask(false);
      return;
    }
    onAddTask({
      text: newTaskText.trim(),
      preference: newTaskPref,
    });
    setNewTaskText("");
    setNewTaskPref("next");
    setIsAddingTask(false);
  };

  return (
    <article className="dump-viewer">
      <div className="viewer-nav">
        <button
          type="button"
          onClick={onBack}
          className="viewer-back-btn"
          aria-label="Back to dumps"
        >
          ← Back
        </button>
      </div>

      <header className="viewer-header">
        <h1 className="viewer-title">{dump.title}</h1>
        <div className="viewer-timestamp">
          <time dateTime={new Date(dump.createdAt).toISOString()}>
            {date} · {time}
          </time>
        </div>
      </header>

      {/* Main thought writing — preserved with full whitespace & paragraphs */}
      <section className="viewer-content">
        <div className="viewer-thought-text">{dump.content}</div>
      </section>

      <hr className="viewer-divider" />

      {/* Secondary attached tasks */}
      <section className="viewer-tasks-section">
        <div className="viewer-tasks-header">
          <h2 className="viewer-tasks-title">Tasks</h2>
          {!isAddingTask && (
            <button
              type="button"
              onClick={() => setIsAddingTask(true)}
              className="inline-add-task-btn"
            >
              + Add task
            </button>
          )}
        </div>

        {dump.tasks.length === 0 && !isAddingTask ? (
          <p className="no-tasks-hint">No tasks attached to this dump.</p>
        ) : (
          <div className="viewer-tasks-list">
            {sortedTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                onToggle={onToggleTask}
                onUpdatePreference={onUpdatePreference}
                onDelete={onDeleteTask}
                loggedWinTexts={todayWinTexts}
                onLogWin={onLogWin}
              />
            ))}
          </div>
        )}

        {isAddingTask && (
          <div className="inline-task-form">
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder="What needs to be done?"
              className="inline-task-input"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveInlineTask();
                } else if (e.key === "Escape") {
                  setIsAddingTask(false);
                }
              }}
            />
            <div className="inline-task-controls">
              <div className="pref-options">
                {PREFERENCES.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setNewTaskPref(p.value)}
                    className={`pref-btn pref-btn--${p.value} ${
                      newTaskPref === p.value ? "pref-btn--active" : ""
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="inline-task-actions">
                <button
                  type="button"
                  onClick={() => setIsAddingTask(false)}
                  className="dialog-btn dialog-btn--secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveInlineTask}
                  className="dialog-btn dialog-btn--primary"
                  disabled={!newTaskText.trim()}
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <hr className="viewer-divider" />

      <footer className="viewer-actions">
        <button
          type="button"
          onClick={onEdit}
          className="viewer-action-btn viewer-action-btn--edit"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={onDeleteRequest}
          className="viewer-action-btn viewer-action-btn--delete"
        >
          Delete
        </button>
      </footer>
    </article>
  );
}
