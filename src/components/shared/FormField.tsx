import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface FormFieldProps {
  label: string;
  required?: boolean;
  mode: "view" | "edit";
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

/** <FormField mode={view|edit} /> — toggle field readonly/editable theo setDocMode (Spec_02 mục 8) */
export function FormField({
  label,
  required,
  mode,
  error,
  hint,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label className="text-md font-medium text-text-main">
        {label}
        {required && mode === "edit" && <span className="text-danger"> *</span>}
      </label>
      {children}
      {hint && !error && <span className="text-sm text-text-sub">{hint}</span>}
      {error && <span className="text-sm text-danger">{error}</span>}
    </div>
  );
}

/** Ô readonly hiển thị dạng text tĩnh (dùng khi mode=view hoặc field readonly vĩnh viễn) */
export function ReadonlyValue({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-8 items-center rounded-md border border-transparent bg-bg-strip px-2.5 text-md text-text-main">
      {children || <span className="text-text-sub">—</span>}
    </div>
  );
}
