export type NoticeType = "success" | "error" | "warning" | "info";

export interface AdminNoticeDetail {
  message: string;
  type: NoticeType;
}

const EVENT = "admin-notice";

export function notify(message: string, type: NoticeType = "success"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<AdminNoticeDetail>(EVENT, { detail: { message, type } }));
}

export function subscribeNotices(listener: (detail: AdminNoticeDetail) => void): () => void {
  const handler = (event: Event) => {
    listener((event as CustomEvent<AdminNoticeDetail>).detail);
  };
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
