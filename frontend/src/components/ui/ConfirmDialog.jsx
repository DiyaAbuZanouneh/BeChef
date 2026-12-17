import Button from "./Button";
import Modal from "./Modal";

/**
 * Ask before something destructive:
 *   <ConfirmDialog open={!!target} title="Delete user?" message="This cannot be undone."
 *     confirmLabel="Delete" loading={deleting} onConfirm={doDelete} onCancel={() => setTarget(null)} />
 */
export default function ConfirmDialog({
  open,
  title = "Are you sure?",
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  );
}
