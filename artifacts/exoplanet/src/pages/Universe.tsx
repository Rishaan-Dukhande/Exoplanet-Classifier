import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { TopNav } from "@/components/TopNav";
import { useUniverse, type UniverseStar } from "@/hooks/use-universe";
import { useExoplanetContext } from "@/context/exoplanet-context";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Crosshair, Globe2, MapPin, Ruler, Info, Loader2, Scan, Orbit } from "lucide-react";

export type ScanResult = {
  id: string;
  label: "Exoplanet" | "Non-Exoplanet";
  confidence: number;
  probability: number;
  trueLabel: "Exoplanet" | "Non-Exoplanet";
};

export type ScanResponse = {
  scanned: number;
  exoplanetsFound: number;
  exoplanets: ScanResult[];
  results: ScanResult[];
};

type ScreenStar = {
  star: UniverseStar;
  x: number;
  y: number;
  r: number;
  phase: number;
};

const EXO_COLOR = "0, 240, 255"; // primary cyan
const NON_COLOR = "175, 185, 205"; // dim slate

export default function Universe() {
  const { stars, field, loading, error } = useUniverse();
  const { activeSampleId, predictSample, prediction, analyzing } = useExoplanetContext();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const screenStarsRef = useRef<ScreenStar[]>([]);
  const maxDistRef = useRef<number>(Infinity);
  const selectedRef = useRef<string | null>(null);
  const hoveredRef = useRef<string | null>(null);

  const distExtent = useMemo(() => {
    if (stars.length === 0) return { min: 300, max: 3000 };
    let min = Infinity;
    let max = -Infinity;
    for (const s of stars) {
      if (s.distanceLy < min) min = s.distanceLy;
      if (s.distanceLy > max) max = s.distanceLy;
    }
    return { min: Math.floor(min), max: Math.ceil(max) };
  }, [stars]);

  const [maxDist, setMaxDist] = useState<number>(3000);
  const [hovered, setHovered] = useState<{ star: UniverseStar; x: number; y: number } | null>(null);

  // Batch scan state
  const [scanCount, setScanCount] = useState<number>(50);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);

  useEffect(() => {
    setMaxDist(distExtent.max);
  }, [distExtent.max]);

  useEffect(() => {
    maxDistRef.current = maxDist;
  }, [maxDist]);

  useEffect(() => {
    selectedRef.current = activeSampleId;
  }, [activeSampleId]);

  const visibleCount = useMemo(
    () => stars.filter((s) => s.distanceLy <= maxDist).length,
    [stars, maxDist],
  );

  const selectedStar = useMemo(
    () => stars.find((s) => s.id === activeSampleId) || null,
    [stars, activeSampleId],
  );

  // Canvas rendering + interaction
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || stars.length === 0 || !field) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;

    const cosDec = Math.cos((field.decCenter * Math.PI) / 180);

    const computePositions = () => {
      const cx = width / 2;
      const cy = height / 2;
      const plotR = Math.max(1, Math.min(width, height) / 2 - 36);
      const positions: ScreenStar[] = stars.map((star) => {
        const dRa = (star.ra - field.raCenter) * cosDec;
        const dDec = star.dec - field.decCenter;
        const x = cx - (dRa / field.radiusDeg) * plotR;
        const y = cy - (dDec / field.radiusDeg) * plotR;
        // closer stars render larger
        const t = Math.min(
          1,
          Math.max(0, (star.distanceLy - distExtent.min) / (distExtent.max - distExtent.min || 1)),
        );
        const r = 3.4 - t * 2.2;
        return { star, x, y, r, phase: Math.random() * Math.PI * 2 };
      });
      screenStarsRef.current = positions;
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = container.clientWidth;
      height = container.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      computePositions();
    };

    const drawField = () => {
      const cx = width / 2;
      const cy = height / 2;
      const plotR = Math.max(1, Math.min(width, height) / 2 - 36);

      // grid lines
      ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
      ctx.lineWidth = 1;
      const step = 44;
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

      // field boundary
      ctx.strokeStyle = "rgba(0, 240, 255, 0.18)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, plotR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // crosshair at field center
      ctx.strokeStyle = "rgba(0, 240, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx + 10, cy);
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx, cy + 10);
      ctx.stroke();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      drawField();

      const positions = screenStarsRef.current;
      const limit = maxDistRef.current;
      const now = performance.now() / 1000;

      for (const p of positions) {
        if (p.star.distanceLy > limit) continue;
        const isExo = p.star.trueLabel === "Exoplanet";
        const color = isExo ? EXO_COLOR : NON_COLOR;
        const twinkle = 0.55 + 0.45 * Math.sin(now * 1.5 + p.phase);
        const alpha = isExo ? 0.95 : 0.4 * twinkle + 0.25;

        ctx.beginPath();
        if (isExo) {
          ctx.shadowBlur = 8;
          ctx.shadowColor = `rgba(${color}, 0.9)`;
        }
        ctx.fillStyle = `rgba(${color}, ${alpha})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // hovered highlight
      const hoverId = hoveredRef.current;
      if (hoverId) {
        const hp = positions.find((p) => p.star.id === hoverId);
        if (hp && hp.star.distanceLy <= limit) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(hp.x, hp.y, hp.r + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // selected target
      const selId = selectedRef.current;
      if (selId) {
        const sp = positions.find((p) => p.star.id === selId);
        if (sp) {
          const pulse = 8 + 4 * Math.sin(now * 3);
          ctx.strokeStyle = "rgba(162, 0, 255, 0.9)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r + pulse, 0, Math.PI * 2);
          ctx.stroke();

          ctx.shadowBlur = 16;
          ctx.shadowColor = "rgba(162, 0, 255, 1)";
          ctx.fillStyle = "rgba(162, 0, 255, 1)";
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r + 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;

          ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
          ctx.font = "11px monospace";
          ctx.fillText(sp.star.id, sp.x + sp.r + 14, sp.y + 4);
        }
      }

      raf = requestAnimationFrame(render);
    };

    const hitTest = (mx: number, my: number): ScreenStar | null => {
      const positions = screenStarsRef.current;
      const limit = maxDistRef.current;
      let best: ScreenStar | null = null;
      let bestDist = 14 * 14; // px threshold squared
      for (const p of positions) {
        if (p.star.distanceLy > limit) continue;
        const dx = p.x - mx;
        const dy = p.y - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          best = p;
        }
      }
      return best;
    };

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = hitTest(mx, my);
      hoveredRef.current = hit ? hit.star.id : null;
      canvas.style.cursor = hit ? "pointer" : "default";
      if (hit) {
        setHovered({ star: hit.star, x: mx, y: my });
      } else {
        setHovered(null);
      }
    };

    const onLeave = () => {
      hoveredRef.current = null;
      setHovered(null);
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = hitTest(mx, my);
      if (hit) {
        predictSample(hit.star.id, []);
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("click", onClick);
    render();

    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("click", onClick);
    };
  }, [stars, field, distExtent.min, distExtent.max, predictSample]);

  const showPrediction =
    prediction && selectedStar && prediction.label && !analyzing;

  const handleScan = useCallback(async () => {
    setScanLoading(true);
    setScanError(null);
    setScanResult(null);
    try {
      const res = await fetch("/exo-api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: scanCount }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Scan failed: ${res.status}`);
      }
      const data: ScanResponse = await res.json();
      setScanResult(data);
    } catch (err: any) {
      setScanError(err.message || "Scan failed");
    } finally {
      setScanLoading(false);
    }
  }, [scanCount]);

  return (
    <div
      className="min-h-screen w-full bg-background relative selection:bg-primary/30"
      style={{
        backgroundImage: `url('/space-bg.png')`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundAttachment: "fixed",
      }}
    >
      <div className="absolute inset-0 bg-background/80 backdrop-blur-[2px] z-0" />

      <div className="relative z-10 max-w-7xl mx-auto p-4 md:p-6 lg:p-8 flex flex-col gap-6">
        <TopNav />

        {/* HEADER */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tighter uppercase text-glow">
              Universe <span className="font-light text-muted-foreground">Map</span>
            </h1>
            <p className="font-mono text-xs text-muted-foreground mt-2 max-w-xl">
              Every star in the survey catalog, charted across the observed field. Hover to inspect,
              click to classify.
            </p>
          </div>
          {field && (
            <div className="font-mono text-xs text-muted-foreground text-right flex flex-col items-end">
              <span>FIELD: {field.name}</span>
              <span>REGION: {field.constellation}</span>
              <span className="text-primary mt-1">
                TARGETS: {field.starCount} / EXO: {field.exoplanetCount}
              </span>
            </div>
          )}
        </header>

        {error && (
          <Alert variant="destructive" className="bg-destructive/10 border-destructive/30">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="font-mono text-xs ml-2">{error}</AlertDescription>
          </Alert>
        )}

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* SKY CHART */}
          <div className="lg:col-span-8 relative">
            <div
              ref={containerRef}
              className="relative w-full h-[480px] md:h-[620px] rounded-lg border border-border/40 bg-card/20 overflow-hidden"
            >
              <canvas ref={canvasRef} className="absolute inset-0" />

              {loading && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    CHARTING STAR FIELD...
                  </div>
                </div>
              )}

              <div className="absolute top-4 left-4 font-mono text-xs text-muted-foreground/60 tracking-widest uppercase pointer-events-none">
                Sky Chart // RA-DEC Projection
              </div>

              {/* tooltip */}
              {hovered && (
                <div
                  className="absolute z-20 pointer-events-none bg-background/95 border border-primary/40 rounded-md px-3 py-2 font-mono text-xs shadow-lg box-glow"
                  style={{
                    left: Math.min(hovered.x + 14, (containerRef.current?.clientWidth || 0) - 180),
                    top: Math.min(hovered.y + 14, (containerRef.current?.clientHeight || 0) - 90),
                  }}
                >
                  <div className="text-primary font-bold">{hovered.star.id}</div>
                  <div
                    className={
                      hovered.star.trueLabel === "Exoplanet"
                        ? "text-primary"
                        : "text-muted-foreground"
                    }
                  >
                    {hovered.star.trueLabel}
                  </div>
                  <div className="text-muted-foreground mt-1">
                    {hovered.star.distanceLy.toLocaleString()} ly
                  </div>
                  <div className="text-muted-foreground/70">
                    RA {hovered.star.ra.toFixed(2)} / DEC {hovered.star.dec.toFixed(2)}
                  </div>
                </div>
              )}
            </div>

            {/* LEGEND */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-3 font-mono text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: `rgb(${EXO_COLOR})`, boxShadow: `0 0 6px rgb(${EXO_COLOR})` }}
                />
                Exoplanet host
              </span>
              <span className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: `rgb(${NON_COLOR})` }}
                />
                Non-exoplanet
              </span>
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full border-2" style={{ borderColor: "#A200FF" }} />
                Selected target
              </span>
              <span className="text-muted-foreground/60">Larger dot = closer to Earth</span>
            </div>
          </div>

          {/* SIDE PANEL */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            {/* DISTANCE EXPLORER */}
            <div className="rounded-lg border border-border/40 bg-card/30 p-5">
              <div className="flex items-center gap-2 mb-4">
                <Ruler className="h-4 w-4 text-primary" />
                <h2 className="font-mono text-xs uppercase tracking-widest text-foreground">
                  <strong>Distance Explorer</strong>
                </h2>
              </div>
              <div className="flex items-baseline justify-between mb-3">
                <span className="font-mono text-2xl font-bold text-glow">
                  {maxDist.toLocaleString()}
                </span>
                <span className="font-mono text-xs text-muted-foreground">light years</span>
              </div>
              <Slider
                min={distExtent.min}
                max={distExtent.max}
                step={10}
                value={[maxDist]}
                onValueChange={(v) => setMaxDist(v[0])}
                disabled={loading}
                data-testid="slider-distance"
              />
              <p className="font-mono text-xs text-muted-foreground mt-3">
                Showing{" "}
                <span className="text-primary">{visibleCount.toLocaleString()}</span> of{" "}
                {stars.length.toLocaleString()} stars within range.
              </p>
            </div>

            {/* SELECTED TARGET */}
            <div className="rounded-lg border border-border/40 bg-card/30 p-5 flex-1">
              <div className="flex items-center gap-2 mb-4">
                <Crosshair className="h-4 w-4 text-[#A200FF]" />
                <h2 className="font-mono text-xs uppercase tracking-widest text-foreground">
                  <strong>Selected Target</strong>
                </h2>
              </div>

              {!selectedStar && activeSampleId === "custom-upload" ? (
                <p className="font-mono text-xs text-muted-foreground">
                  Your uploaded light curve has no catalog sky position, so it cannot be plotted on
                  the map. Select a catalog star to see it charted here.
                </p>
              ) : selectedStar ? (
                <div className="flex flex-col gap-3">
                  <div className="font-mono text-xl font-bold text-glow">{selectedStar.id}</div>
                  <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground/60 uppercase">Catalog Label</span>
                      <span
                        className={
                          selectedStar.trueLabel === "Exoplanet"
                            ? "text-primary"
                            : "text-foreground"
                        }
                      >
                        {selectedStar.trueLabel}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground/60 uppercase flex items-center gap-1">
                        <Globe2 className="h-3 w-3" /> Distance
                      </span>
                      <span className="text-foreground">
                        {selectedStar.distanceLy.toLocaleString()} ly
                      </span>
                    </div>
                    <div className="flex flex-col gap-1 col-span-2">
                      <span className="text-muted-foreground/60 uppercase flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> Coordinates
                      </span>
                      <span className="text-foreground">
                        RA {selectedStar.ra.toFixed(3)} / DEC {selectedStar.dec.toFixed(3)}
                      </span>
                    </div>
                  </div>

                  {analyzing && (
                    <div className="flex items-center gap-2 font-mono text-xs text-primary mt-1">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      ANALYZING LIGHT CURVE...
                    </div>
                  )}

                  {showPrediction && (
                    <div className="mt-1 rounded-md border border-border/40 bg-background/40 p-3">
                      <div className="font-mono text-xs text-muted-foreground/60 uppercase mb-1">
                        Model Verdict
                      </div>
                      <div
                        className={`font-mono text-lg font-bold ${
                          prediction!.label === "Exoplanet" ? "text-primary text-glow" : "text-foreground"
                        }`}
                      >
                        {prediction!.label}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground mt-1">
                        Confidence {(prediction!.confidence * 100).toFixed(1)}%
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={() => predictSample(selectedStar.id, [])}
                    disabled={analyzing}
                    variant="outline"
                    className="mt-1 font-mono text-xs uppercase tracking-widest border-primary/40 text-primary hover:bg-primary/15"
                    data-testid="button-classify-selected"
                  >
                    {analyzing ? "Analyzing..." : "Run Classifier"}
                  </Button>
                </div>
              ) : (
                <p className="font-mono text-xs text-muted-foreground">
                  No target selected. Click any star on the chart to inspect and classify it. Your
                  selection stays in sync with the Classifier tab.
                </p>
              )}
            </div>

            {/* HONEST NOTE */}
            {field && (
              <div className="rounded-lg border border-border/30 bg-muted/10 p-4">
                <div className="flex items-start gap-2">
                  <Info className="h-4 w-4 text-muted-foreground/70 flex-shrink-0 mt-0.5" />
                  <p className="font-mono text-[11px] leading-relaxed text-muted-foreground/70">
                    {field.note}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BATCH SCAN SECTION */}
        <div className="mt-6 rounded-lg border border-border/40 bg-card/20 p-5 md:p-6">
          <div className="flex items-center gap-2 mb-5">
            <Scan className="h-4 w-4 text-primary" />
            <h2 className="font-mono text-xs uppercase tracking-widest text-foreground">
              <strong>Deep Field Scan</strong>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Controls */}
            <div className="md:col-span-4 flex flex-col gap-4">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-xs text-muted-foreground uppercase tracking-widest">
                  <strong>Scan Range</strong>
                </span>
                <span className="font-mono text-xl font-bold text-glow">
                  {scanCount}
                </span>
              </div>
              <Slider
                min={1}
                max={570}
                step={1}
                value={[scanCount]}
                onValueChange={(v) => setScanCount(v[0])}
                disabled={scanLoading || loading}
                data-testid="slider-scan-count"
              />
              <p className="font-mono text-xs text-muted-foreground/60">
                Select how many stars to run through the CNN model.
              </p>

              <Button
                onClick={handleScan}
                disabled={scanLoading || loading}
                className="w-full font-mono text-xs uppercase tracking-widest gap-2"
                variant="default"
              >
                {scanLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <strong>SCANNING FIELD...</strong>
                  </>
                ) : (
                  <>
                    <Scan className="h-4 w-4" />
                    <strong>INITIATE SCAN</strong>
                  </>
                )}
              </Button>

              {scanError && (
                <Alert variant="destructive" className="bg-destructive/10 border-destructive/30">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="font-mono text-xs ml-2">
                    {scanError}
                  </AlertDescription>
                </Alert>
              )}
            </div>

            {/* Results */}
            <div className="md:col-span-8">
              {!scanResult && !scanLoading && (
                <div className="h-full flex items-center justify-center min-h-[160px] rounded-md border border-border/30 bg-card/20">
                  <div className="text-muted-foreground/40 font-mono text-xs tracking-widest text-center">
                    SCAN READY
                    <br />
                    <span className="text-muted-foreground/25">
                      ADJUST SLIDER AND PRESS INITIATE SCAN
                    </span>
                  </div>
                </div>
              )}

              {scanLoading && (
                <div className="h-full flex items-center justify-center min-h-[160px] rounded-md border border-primary/20 bg-primary/5 animate-pulse">
                  <div className="text-primary/70 font-mono text-sm tracking-widest text-center">
                    NEURAL NETWORK SCANNING
                    <br />
                    <span className="text-primary/40 text-xs">
                      {scanCount} STARS IN PROGRESS
                    </span>
                  </div>
                </div>
              )}

              {scanResult && (
                <div className="flex flex-col gap-4">
                  {/* Summary */}
                  <div className="rounded-md border border-primary/20 bg-primary/5 p-4">
                    <div className="font-mono text-xs text-muted-foreground/70 uppercase tracking-widest mb-2">
                      Scan Summary
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-bold text-primary text-glow">
                        {scanResult.exoplanetsFound}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        exoplanet candidates identified out of {scanResult.scanned} scanned
                      </span>
                    </div>
                    <div className="font-mono text-xs text-muted-foreground/50 mt-2">
                      Model accuracy on this slice: {Math.round(
                        (scanResult.results.filter((r) => r.label === r.trueLabel).length / scanResult.results.length) * 100
                      )}%
                    </div>
                  </div>

                  {/* Exoplanet list */}
                  {scanResult.exoplanets.length > 0 && (
                    <div>
                      <div className="font-mono text-xs text-muted-foreground/70 uppercase tracking-widest mb-2">
                        Identified Candidates
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {scanResult.exoplanets.map((exo) => (
                          <div
                            key={exo.id}
                            className="rounded-md border border-primary/20 bg-primary/5 p-2 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2">
                              <Orbit className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                              <span className="font-mono text-xs text-primary font-bold">
                                {exo.id}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {(exo.confidence * 100).toFixed(0)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
