'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = useMemo(() => {
    if (!mounted) return true;
    if (theme === 'system') return resolvedTheme === 'dark';
    return theme === 'dark';
  }, [mounted, resolvedTheme, theme]);

  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className="relative h-9 w-9 rounded-full border border-border/80 bg-card hover:bg-secondary"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[#ffa116]" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </Button>
  );
}
