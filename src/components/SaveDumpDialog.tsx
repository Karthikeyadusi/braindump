import { useState, useRef, useEffect } from "react";
import type { TaskPreference } from "../types/dump";
import { getDefaultTitle, generateId } from "../hooks/useDumps";

export interface TaskDraft {
  tempId: string;
  text: string;
  preference: TaskPreference;
}

interface SaveDumpDialogProps {
  content: string;
  onSave: (params: {
    title: string;
    content: string;
    tasks: Array<{ text: string; preference: TaskPreference }>;
  }) => void;
  onCancel: () => void;
}

const PREFERENCES: Array<{ value: TaskPreference; label: string }> = [
  { value: "next", label: "Next" },
  { value: "soon", label: "Soon" },
  { value: "later", label: "Later" },
  { value: "someday", label: "Someday" },
];

export default function SaveDumpDialog({
  content,
  onSave,
  onCancel,
}: SaveDumpDialogProps) {
  const [title, setTitle] = useState(() => getDefaultTitle());
  const [tasks, setTasks] = useState<TaskDraft[]>([]);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleInputRef.current?.select();
  }, []);

  const handleAddTask = () => {
    setTasks((prev) => [
      ...prev,
      {
        tempId: generateId(),
        text: "",
        preference: "next",
      },
    ]);
  };

  const handleUpdateTaskText = (tempId: string, text: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.tempId === tempId ? { ...t, text } : t))
    );
  };

  const handleUpdateTaskPref = (tempId: string, preference: TaskPreference) => {
    setTasks((prev) =>
      prev.map((t) => (t.tempId === tempId ? { ...t, preference } : t))
    );
  };

  const handleRemoveTask = (tempId: string) => {
    setTasks((prev) => prev.filter((t) => t.tempId !== tempId));
  };

  const handleSave = () => {
    const finalTitle = title.trim() || getDefaultTitle();
    const finalTasks = tasks
      .filter((t) => t.text.trim().length > 0)
      .map((t) => ({
        text: t.text.trim(),
        preference: t.preference,
      }));

    onSave({
      title: finalTitle,
      content,
      tasks: finalTasks,
    });
  };

  return (
    <div className="save-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <div className="save-dialog">
        <div className="save-dialog-header">
          <h2 id="dialog-title" className="dialog-title">
            Name this dump
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="dialog-close-btn"
            aria-label="Back to writing"
          >
            ✕
          </button>
        </div>

        <div className="dialog-body">
          <div className="form-group">
            <label htmlFor="dump-title-input" className="form-label sr-only">
              Dump Title
            </label>
            <input
              id="dump-title-input"
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="title-input"
              placeholder="Give this thought a name..."
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSave();
                }
              }}
            />
          </div>

          <div className="dialog-tasks-section">
            <div className="dialog-tasks-header">
              <span className="section-label">Tasks (Optional)</span>
              <button
                type="button"
                onClick={handleAddTask}
                className="add-task-btn"
              >
                + Add task
              </button>
            </div>

            {tasks.length > 0 && (
              <div className="task-drafts-list">
                {tasks.map((task, index) => (
                  <div key={task.tempId} className="task-draft-card">
                    <div className="task-draft-top">
                      <input
                        type="text"
                        value={task.text}
                        onChange={(e) =>
                          handleUpdateTaskText(task.tempId, e.target.value)
                        }
                        placeholder={`Task ${index + 1} (e.g. Update resume)`}
                        className="task-draft-input"
                        autoFocus={index === tasks.length - 1}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveTask(task.tempId)}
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
                            onClick={() =>
                              handleUpdateTaskPref(task.tempId, p.value)
                            }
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
        </div>

        <div className="dialog-footer">
          <button
            type="button"
            onClick={onCancel}
            className="dialog-btn dialog-btn--secondary"
          >
            Back to writing
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="dialog-btn dialog-btn--primary"
          >
            Save dump
          </button>
        </div>
      </div>
    </div>
  );
}
