interface DeleteConfirmDialogProps {
  title?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmDialog({
  title = "Delete this dump?",
  onConfirm,
  onCancel,
}: DeleteConfirmDialogProps) {
  return (
    <div
      className="delete-dialog-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      aria-describedby="delete-dialog-desc"
    >
      <div className="delete-dialog">
        <h3 id="delete-dialog-title" className="delete-dialog-title">
          {title}
        </h3>
        <p id="delete-dialog-desc" className="delete-dialog-desc">
          This can't be undone.
        </p>

        <div className="delete-dialog-actions">
          <button
            type="button"
            onClick={onCancel}
            className="dialog-btn dialog-btn--secondary"
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="dialog-btn dialog-btn--danger"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
