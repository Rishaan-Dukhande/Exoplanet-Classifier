import { useEffect, useRef } from "react";

export function StarMap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
    };
    
    resize();
    window.addEventListener("resize", resize);

    // Generate stars
    const stars: {x: number, y: number, r: number, a: number, v: number}[] = [];
    for (let i = 0; i < 200; i++) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.5 + 0.1,
        a: Math.random(),
        v: (Math.random() - 0.5) * 0.02
      });
    }

    // Grid / Map lines
    const drawGrid = () => {
      ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
      ctx.lineWidth = 1;
      
      const size = 40;
      for (let x = 0; x < canvas.width; x += size) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += size) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    };

    const drawTargetZones = () => {
      // Kepler Field
      ctx.strokeStyle = "rgba(0, 240, 255, 0.3)";
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.rect(canvas.width * 0.2, canvas.height * 0.3, 120, 80);
      ctx.stroke();
      
      ctx.fillStyle = "rgba(0, 240, 255, 0.5)";
      ctx.font = "10px monospace";
      ctx.fillText("KEPLER FOV", canvas.width * 0.2, canvas.height * 0.3 - 5);

      // TESS Sector
      ctx.strokeStyle = "rgba(162, 0, 255, 0.3)";
      ctx.beginPath();
      ctx.arc(canvas.width * 0.7, canvas.height * 0.6, 60, 0, Math.PI * 2);
      ctx.stroke();
      
      ctx.fillStyle = "rgba(162, 0, 255, 0.5)";
      ctx.fillText("TESS SECTOR", canvas.width * 0.7 - 35, canvas.height * 0.6 - 65);
      
      ctx.setLineDash([]);
    };

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      drawGrid();

      // Draw stars
      stars.forEach(star => {
        star.a += star.v;
        if (star.a <= 0 || star.a >= 1) star.v = -star.v;
        
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0.1, star.a)})`;
        ctx.fill();
      });

      drawTargetZones();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="w-full h-full relative rounded-lg border border-border/30 bg-card/10 overflow-hidden group">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-[1] rounded-tl-[1px] rounded-tr-[1px] rounded-br-[1px] rounded-bl-[1px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent pointer-events-none" />
      <div className="absolute bottom-4 left-4 font-mono text-xs text-muted-foreground/50 tracking-widest uppercase">
        SKY CHART REGION SECTOR 7G
      </div>
      <div className="absolute top-4 right-4 flex gap-1">
        <span className="w-2 h-2 rounded-sm bg-primary/40 animate-pulse"></span>
        <span className="w-2 h-2 rounded-sm bg-primary/20"></span>
        <span className="w-2 h-2 rounded-sm bg-primary/20"></span>
      </div>
    </div>
  );
}
