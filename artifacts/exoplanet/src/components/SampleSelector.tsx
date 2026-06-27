import { useState, useCallback } from "react";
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
import { Scan, Shuffle } from "lucide-react";
import { cn } from "@/lib/utils";

interface SampleSelectorProps {
  samples: Sample[];
  loading: boolean;
  activeId: string | null;
  onAnalyze: (id: string, flux: number[]) => void;
  disabled: boolean;
}

export function SampleSelector({
  samples,
  loading,
  activeId,
  onAnalyze,
  disabled,
}: SampleSelectorProps) {
  const [selectedId, setSelectedId] = useState<string>("");

  const handleAnalyze = useCallback(() => {
    if (!selectedId) return;
    const sample = samples.find((s) => s.id === selectedId);
    if (sample) {
      onAnalyze(sample.id, sample.flux);
    }
  }, [selectedId, samples, onAnalyze]);

  const handleSurprise = useCallback(() => {
    if (samples.length === 0) return;
    const randomIndex = Math.floor(Math.random() * samples.length);
    const sample = samples[randomIndex];
    setSelectedId(sample.id);
    onAnalyze(sample.id, sample.flux);
  }, [samples, onAnalyze]);

  if (loading) {
    return (
      <div className="w-full flex flex-col gap-3">
        <div className="font-mono text-xs text-primary/70 tracking-widest px-1">
          KNOWN TARGETS
        </div>
        <Skeleton className="h-9 w-full bg-card border border-border/30 rounded-md" />
        <Skeleton className="h-9 w-full bg-card border border-border/30 rounded-md" />
        <Skeleton className="h-9 w-full bg-card border border-border/30 rounded-md" />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="font-mono text-xs text-primary/70 tracking-widest px-1">
        <strong className="font-extrabold text-[14px]">KNOWN TARGETS DATABASE</strong>
      </div>
      <Select
        value={selectedId}
        onValueChange={setSelectedId}
        disabled={disabled || samples.length === 0}
      >
        <SelectTrigger
          className="flex h-9 whitespace-nowrap rounded-md border px-3 py-2 shadow-sm ring-offset-background data-[placeholder]:text-muted-foreground focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1 w-full font-mono text-xs border-border/50 focus:ring-1 focus:ring-primary/50 focus:ring-offset-0 font-extrabold justify-between items-center flex-row text-[#000000] bg-[#21fffdcf]"
        >
          <SelectValue placeholder="SELECT TARGET...">
            <strong>SELECT TARGET...</strong>
          </SelectValue>
        </SelectTrigger>
        <SelectContent
          className="max-h-[240px] bg-card border-border/50 font-mono text-xs"
        >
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
                <span>
                  {sample.id.split("-").pop()?.substring(0, 6) || sample.id}
                </span>
                <span className="text-muted-foreground/50">
                  ({sample.trueLabel.toUpperCase()})
                </span>
              </div>
            </SelectItem>
          ))}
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
        disabled={disabled || samples.length === 0}
        className="w-full font-mono text-xs tracking-widest uppercase gap-2 bg-[#297fe3] hover:bg-[#297fe3]/90 text-white"
        variant="outline"
      >
        <Shuffle className="h-4 w-4" />
        <strong>SURPRISE</strong>
      </Button>
    </div>
  );
}
