import { createContext, useCallback, useContext, type ReactNode } from "react";
import { notify, type NoticeType } from "./notice";

interface ToastContextValue {
  showToast: (message: string, type?: NoticeType) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
};

export default function ToastProvider({ children }: { children: ReactNode }) {
  const showToast = useCallback((message: string, type: NoticeType = "success") => {
    notify(message, type);
  }, []);

  return <ToastContext.Provider value={{ showToast }}>{children}</ToastContext.Provider>;
}
