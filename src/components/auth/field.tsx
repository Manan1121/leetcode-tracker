import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** A labelled input whose error and hint are read out with it. */
export function Field({
  id,
  label,
  error,
  hint,
  describedBy,
  ...props
}: React.ComponentProps<typeof Input> & { id: string; label: string; error?: string; hint?: React.ReactNode; describedBy?: string }) {
  const ids = [error && `${id}-error`, hint && `${id}-hint`, describedBy].filter(Boolean).join(" ");
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} aria-invalid={error ? true : undefined} aria-describedby={ids || undefined} {...props} />
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {hint && <div id={`${id}-hint`}>{hint}</div>}
    </div>
  );
}

export const FormError = ({ id, children }: { id: string; children: string }) => (
  <p id={id} role="alert" className="rounded-lg border border-destructive px-3.5 py-2.5 text-sm font-medium">
    {children}
  </p>
);
