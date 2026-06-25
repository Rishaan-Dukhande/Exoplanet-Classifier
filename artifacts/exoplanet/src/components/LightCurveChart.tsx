import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, ReferenceLine } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

interface LightCurveChartProps {
  data: number[] | null;
  loading: boolean;
}

export function LightCurveChart({ data, loading }: LightCurveChartProps) {
  if (loading) {
    return (
      <div className="w-full h-full relative rounded-lg border border-primary/20 bg-card/50 overflow-hidden flex flex-col items-center justify-center scanline">
        <div className="text-primary animate-pulse font-mono mb-4 text-glow">ANALYZING SIGNAL...</div>
        <div className="w-3/4 h-32 opacity-50">
           <Skeleton className="w-full h-full bg-primary/10" />
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="w-full h-full relative rounded-lg border border-border/50 bg-card/20 flex flex-col items-center justify-center text-muted-foreground font-mono text-sm">
        AWAITING SIGNAL
        <div className="mt-2 text-xs opacity-50">SELECT TARGET TO INITIATE SCAN</div>
      </div>
    );
  }

  const chartData = data.map((value, index) => ({ time: index, flux: value }));

  // Calculate min/max for better domain scaling
  const min = Math.min(...data);
  const max = Math.max(...data);
  const padding = (max - min) * 0.1;

  return (
    <div className="w-full h-full relative rounded-lg border border-primary/20 bg-card/50 p-4">
      <div className="absolute top-4 left-4 z-10 font-mono text-xs text-primary/70 tracking-widest">RELATIVE FLUX</div>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-primary/10" vertical={false} />
          <XAxis 
            dataKey="time" 
            stroke="currentColor" 
            className="text-primary/30 text-[10px]" 
            tick={{ fill: 'currentColor' }} 
            tickFormatter={() => ''} // Hide x-axis numbers to keep it clean
            axisLine={{ strokeOpacity: 0.3 }}
          />
          <YAxis 
            domain={[min - padding, max + padding]} 
            stroke="currentColor" 
            className="text-primary/30 text-[10px] font-mono"
            tick={{ fill: 'currentColor', opacity: 0.5 }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceLine y={0} stroke="currentColor" className="text-primary/20" strokeDasharray="3 3" />
          <Line 
            type="monotone" 
            dataKey="flux" 
            stroke="hsl(var(--primary))" 
            strokeWidth={1.5}
            dot={false} 
            isAnimationActive={true}
            animationDuration={2000}
            animationEasing="ease-out"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
