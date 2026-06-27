import { Link, useLocation } from "wouter";
import { Telescope, Orbit } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/", label: "Classifier", icon: Telescope },
  { href: "/universe", label: "Universe", icon: Orbit },
];

export function TopNav() {
  const [location] = useLocation();

  return (
    <nav className="flex items-center justify-between gap-4 border-b border-border/50 pb-4">
      <div className="flex items-center gap-2">
        {tabs.map((tab) => {
          const active = location === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-md font-mono text-xs uppercase tracking-widest transition-all border",
                active
                  ? "bg-primary/15 text-primary border-primary/40 box-glow"
                  : "text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/30",
              )}
              data-testid={`nav-${tab.label.toLowerCase()}`}
            >
              <Icon className="h-4 w-4" />
              <strong>{tab.label}</strong>
            </Link>
          );
        })}
      </div>
      <div className="hidden sm:flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-primary animate-pulse box-glow" />
        <span className="tracking-widest uppercase">Deep Space Network</span>
      </div>
    </nav>
  );
}
