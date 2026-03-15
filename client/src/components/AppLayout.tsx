import { Link, useLocation } from "wouter";
import { useTheme } from "@/components/ThemeProvider";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import {
  Film,
  Sun,
  Moon,
  Clapperboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-background flex flex-col" data-testid="app-layout">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-[1440px] mx-auto px-4 h-12 flex items-center justify-between">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer group" data-testid="logo-link">
              <div className="w-7 h-7 rounded-lg bg-primary/15 flex items-center justify-center group-hover:bg-primary/25 transition-colors">
                <Clapperboard className="w-4 h-4 text-primary" />
              </div>
              <span className="font-semibold text-sm tracking-tight">Director's Desk</span>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            {location !== "/" && (
              <Link href="/">
                <Button variant="ghost" size="sm" className="text-xs gap-1.5" data-testid="nav-projects">
                  <Film className="w-3.5 h-3.5" />
                  Projects
                </Button>
              </Link>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              className="w-8 h-8 p-0"
              data-testid="theme-toggle"
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border/30 py-3">
        <div className="max-w-[1440px] mx-auto px-4 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">AI Video Production Planner</span>
          <PerplexityAttribution />
        </div>
      </footer>
    </div>
  );
}
