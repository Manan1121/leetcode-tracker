/** The shared frame of every signed-out form. */
export function AuthPage({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md space-y-6 sm:mt-6 sm:rounded-xl sm:border sm:bg-card sm:p-8">
      <div className="space-y-2">
        <h1 className="sm:text-3xl">{title}</h1>
        {intro && <p className="text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
