import { useEffect, useRef, useState } from "react";

type UniverseStar = {
  id: string;
  trueLabel: "Exoplanet" | "Non-Exoplanet";
  ra: number;
  dec: number;
  distanceLy: number;
};

type UniverseField = {
  raCenter: number;
  decCenter: number;
  radiusDeg: number;
};

export function StarMap({ activeSampleId }: { activeSampleId?: string | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stars, setStars] = useState<UniverseStar[]>([]);
  const [field, setField] = useState<UniverseField | null>(null);
  const [activeStar, setActiveStar] = useState<UniverseStar | null>(null);

  // Fetch universe catalog once
  useEffect(() => {
    fetch("/exo-api/universe")
      .then((r) => r.json())
      .then((data) => {
        setStars(data.stars || []);
        setField(data.field || null);
      })
      .catch(() => {});
  }, []);

  // Resolve active star
  useEffect(() => {
    if (activeSampleId && stars.length > 0) {
      setActiveStar(stars.find((s) => s.id === activeSampleId) || null);
    } else {
      setActiveStar(null);
    }
  }, [activeSampleId, stars]);

  // Render canvas
  useEffect(() => {
    if (!field || stars.length === 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;

    const cosDec = Math.cos((field.decCenter * Math.PI) / 180);

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = window.devicePixelRatio || 1;
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const plotR = Math.max(1, Math.min(width, height) / 2 - 20);

      // Grid
      ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
      ctx.lineWidth = 1;
      const step = 30;
      for (let x = (cx % step); x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = (cy % step); y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Field boundary
      ctx.strokeStyle = "rgba(0, 240, 255, 0.12)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, plotR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crosshair at center
      ctx.strokeStyle = "rgba(0, 240, 255, 0.18)";
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();

      // Draw all catalog stars
      stars.forEach((star) => {
        const dRa = (star.ra - field.raCenter) * cosDec;
        const dDec = star.dec - field.decCenter;
        const x = cx - (dRa / field.radiusDeg) * plotR;
        const y = cy - (dDec / field.radiusDeg) * plotR;

        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > plotR * plotR + 20) return;

        const isExo = star.trueLabel === "Exoplanet";
        const isActive = activeStar?.id === star.id;

        if (isActive) {
          // Reticle ring
          ctx.beginPath();
          ctx.strokeStyle = "rgba(0, 240, 255, 0.9)";
          ctx.lineWidth = 1;
          ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.stroke();
          // Crosshairs
          ctx.beginPath();
          ctx.strokeStyle = "rgba(0, 240, 255, 0.6)";
          ctx.moveTo(x - 13, y);
          ctx.lineTo(x + 13, y);
          ctx.moveTo(x, y - 13);
          ctx.lineTo(x, y + 13);
          ctx.stroke();
          // Bright dot
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(0, 240, 255, 1)";
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, isExo ? 2 : 1.1, 0, Math.PI * 2);
          ctx.fillStyle = isExo
            ? "rgba(0, 240, 255, 0.55)"
            : "rgba(175, 185, 205, 0.3)";
          ctx.fill();
        }
      });

      raf = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
    };
  }, [field, stars, activeStar]);

  return (
    <div className="w-full h-full relative rounded-lg border border-border/30 bg-card/10 overflow-hidden group">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full opacity-[1] text-foreground"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent pointer-events-none" />
      <div className="absolute bottom-3 left-3 font-mono text-[10px] tracking-widest uppercase leading-tight text-foreground">
        {activeStar ? (
          <>
            <div className="text-primary/80">{activeStar.id}</div>
            <div>
              RA {activeStar.ra.toFixed(3)} / DEC {activeStar.dec.toFixed(3)}
            </div>
            <div>{activeStar.distanceLy.toFixed(0)} LY</div>
          </>
        ) : (
          "SKY CHART REGION SECTOR 7G"
        )}
      </div>
      {activeStar && (
        <div className="absolute top-3 right-3 font-mono text-[10px] text-primary/70 tracking-wider uppercase">
          LOCKED
        </div>
      )}
      <div className="absolute top-3 left-3 flex gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-primary/40 animate-pulse" />
        <span className="w-1.5 h-1.5 rounded-full bg-primary/20" />
        <span className="w-1.5 h-1.5 rounded-full bg-primary/20" />
      </div>
    </div>
  );
}
