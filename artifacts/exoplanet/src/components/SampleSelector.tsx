import { useState, useCallback, useEffect } from "react";
import { Sample } from "@/hooks/use-exoplanet";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Scan, Shuffle, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

interface SampleSelectorProps {
  samples: Sample[];
  customSamples?: Sample[];
  loading: boolean;
  activeId: string | null;
  onAnalyze: (id: string, flux: number[]) => void;
  disabled: boolean;
}

export function SampleSelector({
  samples,
  customSamples = [],
  loading,
  activeId,
  onAnalyze,
  disabled,
}: SampleSelectorProps) {
  const [selectedId, setSelectedId] = useState<string>("");

  // Sync selectedId when activeId changes from outside (e.g., Surprise)
  useEffect(() => {
    if (activeId) {
      setSelectedId(activeId);
    }
  }, [activeId]);

  const handleAnalyze = useCallback(() => {
    if (!selectedId) return;
    const all = [...samples, ...customSamples];
    const sample = all.find((s) => s.id === selectedId);
    if (sample) {
      onAnalyze(sample.id, sample.flux);
    }
  }, [selectedId, samples, customSamples, onAnalyze]);

  const handleSurprise = useCallback(() => {
    const all = [...samples, ...customSamples];
    if (all.length === 0) return;
    const randomIndex = Math.floor(Math.random() * all.length);
    const sample = all[randomIndex];
    setSelectedId(sample.id);
    onAnalyze(sample.id, sample.flux);
  }, [samples, customSamples, onAnalyze]);

  if (loading) {
    return (
      <div className="w-full flex flex-col gap-3">
        <div className="font-mono text-xs text-primary/70 tracking-widest px-1">
          <strong>KNOWN TARGETS DATABASE</strong>
        </div>
        <Skeleton className="h-9 w-full bg-card border border-border/30 rounded-md" />
        <Skeleton className="h-9 w-full bg-card border border-border/30 rounded-md" />
        <Skeleton className="h-9 w-full bg-card border border-border/30 rounded-md" />
      </div>
    );
  }

  const allEmpty = samples.length === 0 && customSamples.length === 0;

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="font-mono text-xs text-primary/70 tracking-widest px-1">
        <strong>KNOWN TARGETS DATABASE</strong>
      </div>
      <Select
        value={selectedId}
        onValueChange={setSelectedId}
        disabled={disabled || allEmpty}
      >
        <SelectTrigger
          className={cn(
            "w-full h-9 font-mono text-xs border-border/50",
            "bg-[#0d9488]/20 hover:bg-[#0d9488]/30",
            "text-[#5eead4] font-bold",
            "focus:ring-1 focus:ring-[#5eead4]/50 focus:ring-offset-0",
            "[&>span]:line-clamp-1"
          )}
        >
          <SelectValue placeholder="SELECT TARGET..." />
        </SelectTrigger>
        <SelectContent className="max-h-[260px] bg-card border-border/50 font-mono text-xs p-0">
          {samples.length > 0 && (
            <>
              <div className="px-2 py-1.5 text-[10px] text-muted-foreground/60 tracking-widest uppercase font-bold">
                Known Targets
              </div>
              {samples.map((sample) => (
                <SelectItem
                  key={sample.id}
                  value={sample.id}
                  className={cn(
                    "cursor-pointer text-xs focus:bg-primary/10 focus:text-primary",
                    activeId === sample.id && "text-primary"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "inline-block w-2 h-2 rounded-full",
                        sample.trueLabel === "Exoplanet"
                          ? "bg-primary"
                          : "bg-muted-foreground"
                      )}
                    />
                    <span>{sample.id}</span>
                    <span className="text-muted-foreground/50">
                      ({sample.trueLabel.toUpperCase()})
                    </span>
                  </div>
                </SelectItem>
              ))}
            </>
          )}
          {customSamples.length > 0 && (
            <>
              <div className="px-2 py-1.5 text-[10px] text-muted-foreground/60 tracking-widest uppercase font-bold mt-1">
                Custom Uploads
              </div>
              {customSamples.map((sample) => (
                <SelectItem
                  key={sample.id}
                  value={sample.id}
                  className={cn(
                    "cursor-pointer text-xs focus:bg-[#0d9488]/10 focus:text-[#5eead4]",
                    activeId === sample.id && "text-[#5eead4]"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Upload className="h-3 w-3 text-[#5eead4]/70" />
                    <span>{sample.id}</span>
                  </div>
                </SelectItem>
              ))}
            </>
          )}
          {allEmpty && (
            <div className="px-2 py-3 text-muted-foreground/40 text-xs text-center">
              No targets available
            </div>
          )}
        </SelectContent>
      </Select>

      <Button
        onClick={handleAnalyze}
        disabled={disabled || !selectedId}
        className="w-full font-mono text-xs tracking-widest uppercase gap-2"
        variant="default"
      >
        <Scan className="h-4 w-4" />
        <strong>ANALYZE STAR</strong>
      </Button>
      <Button
        onClick={handleSurprise}
        disabled={disabled || allEmpty}
        className="w-full font-mono text-xs tracking-widest uppercase gap-2 bg-[#297fe3] hover:bg-[#297fe3]/90 text-white"
        variant="outline"
      >
        <Shuffle className="h-4 w-4" />
        <strong>SURPRISE</strong>
      </Button>
    </div>
  );
}
