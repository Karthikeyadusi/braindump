import type { Dump } from "../types/dump";
import DumpCard from "./DumpCard";

interface DumpListProps {
  dumps: Dump[];
  onSelectDump: (dump: Dump) => void;
  onNewDumpClick?: () => void;
}

export default function DumpList({
  dumps,
  onSelectDump,
  onNewDumpClick,
}: DumpListProps) {
  return (
    <section className="dump-archive-section">
      <div className="dump-archive-header">
        <h2 className="archive-title">YOUR DUMPS</h2>
        {dumps.length > 0 && (
          <span className="archive-count">{dumps.length}</span>
        )}
      </div>

      {dumps.length === 0 ? (
        <div className="empty-archive-state">
          <p className="empty-title">Nothing here yet.</p>
          <p className="empty-subtitle">Write something down.</p>
          {onNewDumpClick && (
            <button
              type="button"
              onClick={onNewDumpClick}
              className="empty-action-btn"
            >
              Start a brain dump
            </button>
          )}
        </div>
      ) : (
        <div className="dump-cards-list">
          {dumps.map((dump) => (
            <DumpCard key={dump.id} dump={dump} onSelect={onSelectDump} />
          ))}
        </div>
      )}
    </section>
  );
}
