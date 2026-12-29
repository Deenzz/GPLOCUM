import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ConfirmDialogState } from '../types/locum';

interface ConfirmDialogProps {
  state: ConfirmDialogState | null;
  onClose: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ state, onClose }) => {
  useEffect(() => {
    if (!state?.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state?.open, onClose]);

  if (!state?.open) return null;

  const isDanger = state.variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isDanger
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  : 'bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3
                id="confirm-dialog-title"
                className="text-base font-semibold text-[#141923] dark:text-[#eef2f6]"
              >
                {state.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#475467] dark:text-[#9aa5b8] leading-relaxed">
                {state.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#141923] hover:bg-[#f2f4f7] dark:text-[#9aa5b8] dark:hover:text-white dark:hover:bg-[#1e2636] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {state.details && state.details.length > 0 && (
          <ul className="mt-4 max-h-36 overflow-y-auto rounded-lg bg-[#f6f7f9] dark:bg-[#0d1117] px-3.5 py-2.5 text-xs font-mono text-[#344054] dark:text-[#cbd5e1] space-y-1">
            {state.details.map((line, i) => (
              <li key={i} className="truncate">
                {line}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] bg-white dark:bg-[#141923] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331] transition-colors whitespace-nowrap shrink-0"
          >
            {state.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            onClick={async () => {
              await state.onConfirm();
              onClose();
            }}
            className={`px-4 py-2 text-sm font-medium rounded-lg text-white transition-colors whitespace-nowrap shrink-0 ${
              isDanger
                ? 'bg-rose-700 hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-700'
                : 'bg-[#0f766e] hover:bg-[#115e59] dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf]'
            }`}
          >
            {state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
