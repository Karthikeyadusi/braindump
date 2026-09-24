import type { Dump } from "../types/dump";
import { formatDumpTimestamp } from "../utils/date";

interface DumpCardProps {
  dump: Dump;
  onSelect: (dump: Dump) => void;
}

export default function DumpCard({ dump, onSelect }: DumpCardProps) {
  const taskCount = dump.tasks.length;
  const completedCount = dump.tasks.filter((t) => t.completed).length;

  let taskMetaText = "No tasks";
  if (taskCount === 1) {
    taskMetaText = `1 task · ${completedCount} completed`;
  } else if (taskCount > 1) {
    taskMetaText = `${taskCount} tasks · ${completedCount} completed`;
  }

  return (
    <article
      onClick={() => onSelect(dump)}
      className="dump-card"
      tabIndex={0}
      role="button"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(dump);
        }
      }}
      aria-label={`View dump: ${dump.title}`}
    >
      <h3 className="dump-card-title">{dump.title}</h3>
      <div className="dump-card-meta">
        <span className="dump-card-time">
          {formatDumpTimestamp(dump.createdAt)}
        </span>
        <span className="dump-card-divider">•</span>
        <span className="dump-card-tasks">{taskMetaText}</span>
      </div>
    </article>
  );
}
