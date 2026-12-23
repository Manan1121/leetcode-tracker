import { cn } from "@/lib/utils";

const Block = ({ className }: { className: string }) => <div className={cn("animate-pulse rounded-lg bg-muted", className)} />;

/** Holds a page's shape while its data loads. */
export function PageLoading() {
  return (
    <div className="space-y-10" role="status">
      <span className="sr-only">Loading</span>
      <div className="space-y-3">
        <Block className="h-10 w-72 max-w-full" />
        <Block className="h-5 w-48" />
      </div>
      <Block className="h-28 w-full" />
      <div className="space-y-2">
        {[0, 1, 2, 3].map((i) => <Block key={i} className="h-16 w-full" />)}
      </div>
    </div>
  );
}
