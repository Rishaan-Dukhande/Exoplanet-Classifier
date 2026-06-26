import { PredictionResult } from "@/hooks/use-exoplanet";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Telescope, Zap, Activity, Timer, Crosshair, TrendingUp, BarChart3, Radio } from "lucide-react";

const FEATURE_META: Record<string, { icon: typeof Telescope; color: string; detail: string }> = {
  numTransits: {
    icon: Telescope,
    color: "text-primary",
    detail: "More repeating dips = higher chance of periodic transits. Each dip represents a planet crossing in front of its star.",
  },
  dipDepth: {
    icon: Activity,
    color: "text-primary",
    detail: "Depth of the light dimming. Deeper dips usually mean a larger planet relative to the star (or a closer orbit).",
  },
  periodicity: {
    icon: Timer,
    color: "text-primary",
    detail: "How regularly the dips repeat. High periodicity strongly suggests an orbiting planet on a fixed schedule.",
  },
  blsPower: {
    icon: Radio,
    color: "text-primary",
    detail: "Box Least Squares score - a professional transit detection method. Higher = the signal matches a transit profile better.",
  },
  transitShape: {
    icon: Crosshair,
    color: "text-primary",
    detail: "How closely the dip shape matches the ideal U-shape of a planetary transit. Flat bottoms are good.",
  },
  signalToNoise: {
    icon: BarChart3,
    color: "text-primary",
    detail: "Strength of the transit signal compared to background noise. A clear signal is easier for the AI to detect.",
  },
  consistency: {
    icon: TrendingUp,
    color: "text-primary",
    detail: "How consistent the transit events are. Similar depths and durations across multiple events strongly suggest a planet.",
  },
};

interface PredictionFeaturesProps {
  prediction: PredictionResult | null;
}

export function PredictionFeatures({ prediction }: PredictionFeaturesProps) {
  if (!prediction || !prediction.features) {
    return null;
  }

  const { features, overallScore, topContributingFeatures } = prediction.features;
  const isExoplanet = prediction.label === "Exoplanet";
  const featureEntries = Object.entries(features);
  
  // Sort: exo-direction first, then by score descending
  const sortedFeatures = featureEntries.sort((a, b) => {
    const aDir = a[1].direction === "exo" ? 1 : 0;
    const bDir = b[1].direction === "exo" ? 1 : 0;
    if (aDir !== bDir) return bDir - aDir;
    return b[1].score - a[1].score;
  });

  return (
    <div className="w-full rounded-lg border border-border/40 bg-card/40 p-5 flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          <h2 className="font-mono text-xs uppercase tracking-widest text-foreground">
            Model Analysis
          </h2>
        </div>
        <div className="font-mono text-xs text-muted-foreground">
          {topContributingFeatures.length} {topContributingFeatures.length === 1 ? "feature" : "features"} flagged
        </div>
      </div>

      {/* Overall reasoning summary */}
      <div className="rounded-md border border-border/30 bg-background/60 p-4">
        <div className="font-mono text-xs text-muted-foreground/70 tracking-widest uppercase mb-2">
          Prediction Rationale
        </div>
        <p className="text-sm text-foreground leading-relaxed">
          {isExoplanet
            ? "The AI detected patterns consistent with a planetary transit. Key indicators include periodic light dips, transit-like depth profiles, and a strong BLS detection score. The signal stands out above stellar noise."
            : "The AI did not find compelling transit evidence. The light curve lacks the periodic dip pattern, depth, or box-shaped profile that would indicate a transiting planet. Variations appear more consistent with stellar noise."}
        </p>
        {topContributingFeatures.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {topContributingFeatures.map((f) => (
              <span
                key={f.key}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-sm border border-primary/30 bg-primary/10 text-primary font-mono text-[10px]"
              >
                <Zap className="h-2.5 w-2.5" />
                {f.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Feature score grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sortedFeatures.map(([key, feature]) => {
          const meta = FEATURE_META[key];
          const Icon = meta?.icon || Activity;
          const isExoFeature = feature.direction === "exo";
          const scorePercent = Math.min(100, Math.round(feature.score * 100));
          
          return (
            <div
              key={key}
              className={cn(
                "rounded-md border p-3 flex flex-col gap-2 transition-colors",
                isExoFeature
                  ? "border-primary/20 bg-primary/5"
                  : "border-border/30 bg-background/40"
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className={cn("h-3.5 w-3.5", isExoFeature ? "text-primary" : "text-muted-foreground/60")} />
                  <span className={cn(
                    "font-mono text-xs uppercase tracking-wider",
                    isExoFeature ? "text-primary" : "text-muted-foreground"
                  )}>
                    {feature.description}
                  </span>
                </div>
                <span className={cn(
                  "font-mono text-xs font-bold",
                  isExoFeature ? "text-primary" : "text-muted-foreground/60"
                )}>
                  {scorePercent}%
                </span>
              </div>
              
              <Progress
                value={scorePercent}
                className={cn(
                  "h-1.5",
                  !isExoFeature && "[&>div]:bg-muted-foreground/40"
                )}
              />
              
              <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground/60">
                <span>VALUE: {feature.value}</span>
                <span className={cn(
                  "px-1.5 py-0.5 rounded-sm text-[10px]",
                  isExoFeature
                    ? "bg-primary/15 text-primary"
                    : "bg-muted/30 text-muted-foreground"
                )}>
                  {isExoFeature ? "TRANSIT SIGNAL" : "NOT DETECTED"}
                </span>
              </div>
              
              {meta?.detail && (
                <p className="text-[11px] text-muted-foreground/50 leading-snug">
                  {meta.detail}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Overall signal quality score */}
      <div className="flex items-center gap-3 pt-2 border-t border-border/30">
        <div className="font-mono text-xs text-muted-foreground/70 tracking-widest uppercase">
          Signal Quality Index
        </div>
        <div className="flex-1">
          <Progress
            value={Math.round(overallScore * 100)}
            className={cn(
              "h-2",
              !isExoplanet && "[&>div]:bg-muted-foreground"
            )}
          />
        </div>
        <div className={cn(
          "font-mono text-sm font-bold",
          isExoplanet ? "text-primary" : "text-muted-foreground"
        )}>
          {Math.round(overallScore * 100)}%
        </div>
      </div>
    </div>
  );
}
