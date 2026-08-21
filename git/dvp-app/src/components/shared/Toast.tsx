import { CheckCircle2, X } from "lucide-react";

export interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastState | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-3 rounded-lg bg-ocean-900 px-4 py-2.5 text-white shadow-lg">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-accentCyan" />
      <span className="text-md">{toast.message}</span>
      {toast.actionLabel && toast.onAction && (
        <button
          onClick={toast.onAction}
          className="text-md font-semibold text-accentCyan hover:underline"
        >
          {toast.actionLabel}
        </button>
      )}
      <button onClick={onDismiss} className="rounded-full p-0.5 hover:bg-white/10">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
