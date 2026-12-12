import { Modal } from "./Modal";

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, description, confirmLabel = "Delete", onConfirm, onCancel }: Props) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <div className="space-y-5 p-5">
        <p className="text-sm leading-relaxed text-muted">{description}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg">
            Cancel
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className="rounded-lg bg-danger/15 px-4 py-2 text-sm font-medium text-danger ring-1 ring-danger/30 hover:bg-danger/25"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
