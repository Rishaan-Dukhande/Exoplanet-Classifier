import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

const FACTS = [
  "Kepler monitored over 530,000 stars to detect Earth-sized exoplanets in or near the habitable zone.",
  "A light curve dip of just 0.01% can indicate an Earth-sized planet transiting a Sun-like star.",
  "TESS covers an area of the sky 400 times larger than the Kepler mission.",
  "Convolutional Neural Networks excel at finding transit signatures hidden in stellar noise.",
  "The first exoplanet around a sun-like star, 51 Pegasi b, was discovered in 1995.",
  "Over 5,500 exoplanets have been confirmed to date across various missions.",
  "Transit probability depends heavily on alignment; we only see planets that pass exactly between us and their star.",
];

export function SpaceFacts() {
  const [index, setIndex] = useState(0);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setAnimating(true);
      setTimeout(() => {
        setIndex((prev) => (prev + 1) % FACTS.length);
        setAnimating(false);
      }, 500); // fade out duration
    }, 8000); // Change fact every 8s

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-full rounded-lg border border-border/30 bg-card/20 p-5 relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          <path d="M2 12h20"></path>
        </svg>
      </div>
      
      <div className="font-mono text-xs text-primary/70 tracking-widest mb-3 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
        MISSION INTEL
      </div>
      
      <div className="h-[80px] flex items-center">
        <p className={cn(
          "text-sm leading-relaxed text-muted-foreground transition-opacity duration-500",
          animating ? "opacity-0" : "opacity-100"
        )}>
          {FACTS[index]}
        </p>
      </div>
      
      <div className="flex gap-1 mt-4">
        {FACTS.map((_, i) => (
          <div 
            key={i} 
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              i === index ? "bg-primary" : "bg-border/50"
            )}
          />
        ))}
      </div>
    </div>
  );
}
