import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { UploadCloud, File, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface UploadCSVProps {
  onUpload: (flux: number[]) => void;
  disabled: boolean;
}

export function UploadCSV({ onUpload, disabled }: UploadCSVProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processFile = async (file: File) => {
    if (!file.name.endsWith('.csv')) {
      setError("INVALID FORMAT: EXPECTING .CSV");
      return;
    }

    try {
      const text = await file.text();
      // Parse CSV: assume one column of numbers or comma separated values
      // Handle simple newlines or commas
      const rawValues = text.split(/[\n,]/).map(v => v.trim()).filter(v => v !== "");
      
      const numbers = rawValues.map(v => Number(v));
      const validNumbers = numbers.filter(n => !isNaN(n));

      if (validNumbers.length < 100) {
        setError("INSUFFICIENT DATA: NEED MORE FLUX MEASUREMENTS");
        return;
      }

      setError(null);
      // Downsample for preview if huge, but send full to API if we want, wait, the API expects standard array.
      // Let's send what we parsed.
      onUpload(validNumbers);
    } catch (err) {
      setError("PARSE ERROR: DATA CORRUPTED");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full">
      <div className="font-mono text-xs text-primary/70 tracking-widest px-1 mb-3"><strong>CUSTOM TELEMETRY</strong></div>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={cn(
          "border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 group relative",
          isDragging ? "border-primary bg-primary/5" : "border-border/50 bg-card/20 hover:border-primary/40 hover:bg-card/40",
          disabled && "opacity-50 cursor-not-allowed",
          error && "border-destructive/50 bg-destructive/5"
        )}
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          accept=".csv" 
          className="hidden" 
        />
        
        {error ? (
          <>
            <AlertCircle className="w-8 h-8 text-destructive mb-3 opacity-80" />
            <div className="font-mono text-sm font-bold text-destructive">{error}</div>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-background border border-border/50 flex items-center justify-center mb-3 group-hover:border-primary/40 group-hover:text-primary transition-colors">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div className="font-mono text-sm font-bold text-foreground mb-1">UPLOAD LIGHT CURVE</div>
            <div className="text-xs text-muted-foreground">CSV format • 1 column • ~3197 rows</div>
          </>
        )}
      </div>
    </div>
  );
}
