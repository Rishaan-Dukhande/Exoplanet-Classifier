import { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Telescope,
  Globe,
  Scan,
  Zap,
  Orbit,
  ChevronRight,
} from "lucide-react";

const ONBOARDING_KEY = "exoplanet-onboarding-seen";

const STEPS = [
  {
    title: "Exoplanet Classification System",
    subtitle: "Mission Briefing",
    description:
      "Welcome to the Deep Space Network. This application lets you classify real Kepler and TESS star light curves using a trained neural network. Explore 570 stars, detect transit signals, and see what the AI looks for.",
    icon: Orbit,
  },
  {
    title: "The Classifier",
    subtitle: "Target Selection",
    description:
      "Use the dropdown to select a known star, or click Surprise for a random target. Press Analyze Star to run the CNN model. The result shows the predicted label, confidence level, and a light curve chart.",
    icon: Telescope,
  },
  {
    title: "Model Analysis",
    subtitle: "Explainable AI",
    description:
      "Below the light curve, the Model Analysis panel breaks down what the AI looked for: transit dips, periodicity, signal-to-noise ratio, BLS detection power, and more. Each feature is scored with a Signal Quality Index.",
    icon: Zap,
  },
  {
    title: "The Universe Map",
    subtitle: "Sky Chart",
    description:
      "Switch to the Universe tab to see all 570 stars plotted across Kepler's real field of view. Cyan dots are exoplanet hosts, white dots are non-exoplanets. Click any star to classify it. Use the Distance Explorer slider to filter by range.",
    icon: Globe,
  },
  {
    title: "Deep Field Scan",
    subtitle: "Batch Detection",
    description:
      "Below the map, use the slider to pick how many stars you want to scan, then press Initiate Scan. The model runs in batch mode and returns every exoplanet candidate it found, plus overall accuracy.",
    icon: Scan,
  },
  {
    title: "Ready to Launch",
    subtitle: "Begin Mission",
    description:
      "You can upload your own light curve data via CSV, or explore the full catalog. All predictions use a real Keras CNN trained on Kepler/TESS data. Good hunting.",
    icon: Orbit,
  },
];

export function OnboardingDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const seen = localStorage.getItem(ONBOARDING_KEY);
    if (!seen) {
      setOpen(true);
    }
  }, []);

  const handleClose = useCallback(() => {
    setOpen(false);
    localStorage.setItem(ONBOARDING_KEY, "true");
  }, []);

  const handleNext = useCallback(() => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      handleClose();
    }
  }, [step, handleClose]);

  const current = STEPS[step];
  const Icon = current.icon;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-xl border-border/40 bg-card/95 backdrop-blur-md p-0 overflow-hidden">
        {/* Header visual */}
        <div className="relative bg-gradient-to-b from-primary/10 to-transparent pt-8 pb-6 px-6">
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center justify-center h-12 w-12 rounded-full border border-primary/30 bg-primary/10">
              <Icon className="h-6 w-6 text-primary" />
            </div>
            <div className="text-center">
              <DialogTitle className="font-mono text-sm text-primary/80 tracking-widest uppercase">
                {current.subtitle}
              </DialogTitle>
              <h2 className="text-xl font-bold tracking-tight mt-1">
                {current.title}
              </h2>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 pb-2">
          <DialogDescription className="text-sm text-muted-foreground leading-relaxed text-center">
            {current.description}
          </DialogDescription>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-2 py-4">
          {STEPS.map((s, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              aria-label={`Go to step ${i + 1}: ${s.title}`}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "flex items-center justify-center h-8 w-8 rounded-full transition-all duration-300",
                "focus:outline-none focus:ring-1 focus:ring-primary/60"
              )}
            >
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-all duration-300",
                  i === step
                    ? "w-6 bg-primary"
                    : i < step
                      ? "w-1.5 bg-primary/40"
                      : "w-1.5 bg-muted-foreground/20"
                )}
              />
            </button>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 pb-6">
          <span className="font-mono text-[10px] text-muted-foreground/50 tracking-widest">
            {step + 1} / {STEPS.length}
          </span>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep((s) => s - 1)}
                className="font-mono text-xs tracking-widest uppercase"
              >
                BACK
              </Button>
            )}
            <Button
              onClick={handleNext}
              className="font-mono text-xs tracking-widest uppercase gap-1"
              variant="default"
            >
              {step === STEPS.length - 1 ? "GET STARTED" : "CONTINUE"}
              {step < STEPS.length - 1 && (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
