import { useEffect, useState } from "react";
import { subscribeNotices, type AdminNoticeDetail } from "./notice";

const tone: Record<AdminNoticeDetail["type"], string> = {
  success: "border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-text-primary)]",
  error: "border-red-500/40 bg-red-500/10 text-red-200",
  warning: "border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 text-[var(--color-text-primary)]",
  info: "border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-primary)]",
};

export default function AdminNotice() {
  const [notice, setNotice] = useState<AdminNoticeDetail | null>(null);

  useEffect(() => subscribeNotices(setNotice), []);

  if (!notice) return null;

  return (
    <div
      role="status"
      className={`mb-6 flex items-start justify-between gap-4 rounded-lg border px-4 py-3 text-sm ${tone[notice.type]}`}
    >
      <p>{notice.message}</p>
      <button
        type="button"
        className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
        onClick={() => setNotice(null)}
        aria-label="Dismiss"
      >
        Close
      </button>
    </div>
  );
}
