import { Sample } from "@/hooks/use-exoplanet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface SampleSelectorProps {
  samples: Sample[];
  loading: boolean;
  activeId: string | null;
  onSelect: (id: string, flux: number[]) => void;
  disabled: boolean;
}

export function SampleSelector({ samples, loading, activeId, onSelect, disabled }: SampleSelectorProps) {
  if (loading) {
    return (
      <div className="w-full flex flex-col gap-2">
        <div className="font-mono text-xs text-primary/70 tracking-widest px-1">KNOWN TARGETS</div>
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full bg-card border border-border/30 rounded-md" />
        ))}
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col h-full">
      <div className="font-mono text-xs text-primary/70 tracking-widest px-1 mb-3">KNOWN TARGETS DATABASE</div>
      <ScrollArea className="flex-1 -mx-2 px-2">
        <div className="flex flex-col gap-2 pb-4">
          {samples.map((sample) => (
            <button
              key={sample.id}
              disabled={disabled}
              onClick={() => onSelect(sample.id, sample.flux)}
              className={cn(
                "flex items-center justify-between p-3 rounded-md border text-left transition-all duration-200 group relative overflow-hidden",
                activeId === sample.id 
                  ? "bg-primary/10 border-primary/50" 
                  : "bg-card/40 border-border/50 hover:bg-card hover:border-primary/30",
                disabled && "opacity-50 cursor-not-allowed"
              )}
            >
              {activeId === sample.id && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary box-glow"></div>
              )}
              <div>
                <div className={cn(
                  "font-mono font-bold text-sm",
                  activeId === sample.id ? "text-primary text-glow" : "text-foreground group-hover:text-primary/80"
                )}>
                  TARGET {sample.id.split("-").pop()?.substring(0, 6) || sample.id}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  System ID: {sample.id}
                </div>
              </div>
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-background border border-border/50 group-hover:border-primary/50 transition-colors">
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  sample.trueLabel === "Exoplanet" ? "bg-primary" : "bg-muted-foreground",
                  activeId === sample.id && sample.trueLabel === "Exoplanet" && "box-glow"
                )} />
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
