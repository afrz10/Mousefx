import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CircleSlash,
  Info,
  X,
} from 'lucide-react';
import type { ToastMessage } from '../../types/mousefx';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-[360px] w-full pointer-events-none"
      role="region"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const icon =
          toast.level === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : toast.level === 'warning' ? (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          ) : toast.level === 'error' ? (
            <CircleSlash className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-text)' }} />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border border-white/10 bg-[#14161d]/95 backdrop-blur-md shadow-xl text-xs"
            role="status"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <div className="font-medium text-zinc-100">{toast.title}</div>
              {toast.description && (
                <div className="text-zinc-400 mt-0.5 leading-relaxed">{toast.description}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="p-0.5 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
