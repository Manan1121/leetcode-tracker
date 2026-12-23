import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

const RULES = [
  { label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "A number", test: (p: string) => /\d/.test(p) },
];

export function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="grid gap-1 text-sm sm:grid-cols-2">
      {RULES.map((rule) => {
        const passed = rule.test(password);
        return (
          <li key={rule.label} className={cn("flex items-center gap-2", passed ? "text-foreground" : "text-muted-foreground")}>
            {passed ? <Check aria-hidden className="size-4" /> : <Circle aria-hidden className="mx-1 size-2" />}
            {rule.label}
            <span className="sr-only">{passed ? ", done" : ", still needed"}</span>
          </li>
        );
      })}
    </ul>
  );
}
