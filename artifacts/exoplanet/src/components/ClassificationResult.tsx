import { Progress } from "@/components/ui/progress";
import { PredictionResult } from "@/hooks/use-exoplanet";
import { cn } from "@/lib/utils";

interface ClassificationResultProps {
  prediction: PredictionResult | null;
  loading: boolean;
  actualLabel?: "Exoplanet" | "Non-Exoplanet" | null;
}

export function ClassificationResult({ prediction, loading, actualLabel }: ClassificationResultProps) {
  if (loading) {
    return (
      <div className="w-full p-6 rounded-lg border border-primary/30 bg-primary/5 flex flex-col items-center justify-center min-h-[160px] animate-pulse">
        <div className="text-primary/70 font-mono text-sm tracking-widest mb-2">NEURAL NETWORK STATUS</div>
        <div className="text-2xl font-bold tracking-tight text-primary text-glow">COMPUTING PROBABILITIES</div>
      </div>
    );
  }

  if (!prediction) {
    return (
      <div className="w-full p-6 rounded-lg border border-border/30 bg-card/30 flex flex-col items-center justify-center min-h-[160px]">
        <div className="text-muted-foreground/50 font-mono text-sm tracking-widest text-center">SYSTEM STANDBY</div>
      </div>
    );
  }

  const isExoplanet = prediction.label === "Exoplanet";
  const confidencePercent = Math.round(prediction.confidence * 100);
  
  const statusColor = isExoplanet ? "text-primary" : "text-muted-foreground";
  const bgGlow = isExoplanet ? "box-glow border-primary/50" : "border-muted-foreground/30";

  return (
    <div className={cn("w-full p-6 rounded-lg border bg-card/60 flex flex-col min-h-[160px] transition-all duration-500", bgGlow)}>
      <div className="flex justify-between items-start mb-6">
        <div>
          <div className="font-mono text-xs text-muted-foreground tracking-widest mb-1">CLASSIFICATION</div>
          <div className={cn("text-4xl font-bold uppercase tracking-tight", statusColor, isExoplanet && "text-glow")}>
            {prediction.label}
          </div>
        </div>
        {actualLabel && (
          <div className="text-right">
            <div className="font-mono text-[10px] text-muted-foreground tracking-widest mb-1 uppercase">GROUND TRUTH</div>
            <div className={cn(
              "font-mono text-xs px-2 py-1 rounded border",
              actualLabel === prediction.label ? "bg-green-500/10 border-green-500/30 text-green-400" : "bg-destructive/10 border-destructive/30 text-destructive"
            )}>
              {actualLabel}
            </div>
          </div>
        )}
      </div>

      <div className="mt-auto">
        <div className="flex justify-between items-end mb-2">
          <div className="font-mono text-xs text-muted-foreground tracking-widest">CONFIDENCE LEVEL</div>
          <div className={cn("font-mono text-lg", isExoplanet ? "text-primary" : "text-foreground")}>
            {confidencePercent}%
          </div>
        </div>
        <Progress 
          value={confidencePercent} 
          className={cn("h-2", !isExoplanet && "[&>div]:bg-muted-foreground")}
        />
        <div className="mt-3 font-mono text-[10px] text-muted-foreground/60 flex justify-between">
          <span>MODEL: CNN_KEPLER_TESS_V1</span>
          <span>PROBABILITY_SCORE: {prediction.probability.toFixed(4)}</span>
        </div>
      </div>
    </div>
  );
}
