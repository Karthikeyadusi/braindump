import { useState, useRef, useEffect } from "react";

interface BrainDumpInputProps {
  initialContent?: string;
  focusToken?: number;
  onDone: (content: string) => void;
}

export default function BrainDumpInput({
  initialContent = "",
  focusToken = 0,
  onDone,
}: BrainDumpInputProps) {
  const [content, setContent] = useState(initialContent);
  const [emptyWarning, setEmptyWarning] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setContent(initialContent);
  }, [initialContent]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [focusToken]);

  const handleDone = () => {
    if (!content.trim()) {
      setEmptyWarning(true);
      setTimeout(() => setEmptyWarning(false), 2000);
      textareaRef.current?.focus();
      return;
    }
    onDone(content);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleDone();
    }
  };

  return (
    <div className="dump-input-area">
      <textarea
        ref={textareaRef}
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          if (emptyWarning) setEmptyWarning(false);
        }}
        onKeyDown={handleKeyDown}
        placeholder="What's on your mind?"
        rows={9}
        className="dump-textarea"
        aria-label="Brain dump writing surface"
      />
      <div className="dump-input-footer">
        <div className="dump-hint-container">
          <span className="save-hint">⌘/Ctrl + Enter to finish</span>
          {emptyWarning && (
            <span className="empty-warning-hint">Write something down first.</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleDone}
          className="dump-button"
          disabled={!content.trim()}
        >
          Done
        </button>
      </div>
    </div>
  );
}
