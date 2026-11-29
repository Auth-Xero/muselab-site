import React, { useEffect, useId, useRef } from "react";
import { FiX } from "react-icons/fi";
import Button from "./button";

/**
 * A modal dialog on the native <dialog> element: focus stays inside while it is open,
 * Escape and a click on the backdrop close it, and focus returns to the opener.
 * `describedBy` names the element that explains the dialog when it is not `description`.
 */
export default function Modal({ open, onClose, title, description, describedBy, children, size = "max-w-lg" }) {
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Start in the first field marked data-autofocus instead of the close button.
      const target = dialog.querySelector("[data-autofocus]");
      if (target) target.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={describedBy || (description ? `${id}-desc` : undefined)}
      onCancel={(e) => {
        e.preventDefault();
        if (onClose) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && onClose) onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${size} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl ring-1 ring-slate-600 bg-slate-900/95 text-white p-0 shadow-sm backdrop:bg-blue-950/60 backdrop:backdrop-blur-md`}
    >
      {open && (
        <div className="p-6 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <h2 id={`${id}-title`} className="text-xl lg:text-2xl font-black text-white">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="p-1 -m-1 rounded-md text-white/60 hover:text-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
              aria-label="Close"
            >
              <FiX aria-hidden="true" className="text-xl" />
            </button>
          </div>
          {description && (
            <p id={`${id}-desc`} className="text-white/60 text-sm -mt-2">
              {description}
            </p>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
}

/**
 * A yes/no dialog for an action that cannot be undone. The body (what will happen) is the
 * dialog's description, and focus starts on Cancel, the safe choice.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel = "Confirm",
  danger = true,
  busy = false,
}) {
  const bodyId = useId();
  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title={title} describedBy={bodyId}>
      <div id={bodyId} className="text-white/80 flex flex-col gap-2">
        {children}
      </div>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-2">
        <Button variant="ghost" onClick={onClose} softDisabled={busy} data-autofocus>
          Cancel
        </Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={busy}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
