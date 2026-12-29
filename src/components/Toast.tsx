import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'success' | 'error' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const tone = toast.tone || 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 max-w-sm rounded-lg px-4 py-3 text-sm font-medium shadow-lg border bg-[#141923] text-white border-[#252d3d] dark:bg-[#eef2f6] dark:text-[#141923] dark:border-[#d0d5dd] transition-all"
    >
      {tone === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-400 dark:text-emerald-700 shrink-0" />}
      {tone === 'error' && <AlertCircle className="h-4 w-4 text-rose-400 dark:text-rose-700 shrink-0" />}
      {tone === 'info' && <Info className="h-4 w-4 text-teal-400 dark:text-teal-700 shrink-0" />}
      <span className="leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 p-0.5 rounded opacity-70 hover:opacity-100 transition-opacity"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
