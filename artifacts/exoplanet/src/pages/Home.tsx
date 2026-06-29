import { useExoplanetContext } from "@/context/exoplanet-context";
import { useCallback } from "react";
import { TopNav } from "@/components/TopNav";
import { LightCurveChart } from "@/components/LightCurveChart";
import { ClassificationResult } from "@/components/ClassificationResult";
import { SampleSelector } from "@/components/SampleSelector";
import { UploadCSV } from "@/components/UploadCSV";
import { SpaceFacts } from "@/components/SpaceFacts";
import { EducationalPanel } from "@/components/EducationalPanel";
import { PredictionFeatures } from "@/components/PredictionFeatures";
import { StarMap } from "@/components/StarMap";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export default function Home() {
  const {
    samples,
    customUploads,
    loadingSamples,
    samplesError,
    analyzing,
    prediction,
    predictionError,
    activeFlux,
    activeSampleId,
    predictSample,
    predictCustom,
  } = useExoplanetContext();

  const allSamples = [...samples, ...customUploads];

  // Find the actual label for the current sample to display alongside prediction
  const activeSample = allSamples.find((s) => s.id === activeSampleId);
  const actualLabel = activeSample ? activeSample.trueLabel : null;

  const handleAnalyze = useCallback((id: string, flux: number[]) => {
    if (id.startsWith("CUSTOM-")) {
      predictCustom(flux, id);
    } else {
      predictSample(id, flux);
    }
  }, [predictCustom, predictSample]);

  return (
    <div 
      className="min-h-screen w-full bg-background relative selection:bg-primary/30"
      style={{
        backgroundImage: `url('/space-bg.png')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Dark overlay to ensure text readability against the space background */}
      <div className="absolute inset-0 bg-background/80 backdrop-blur-[2px] z-0 border-t-[2px] border-r-[2px] border-b-[2px] border-l-[2px] rounded-tl-[1px] rounded-tr-[1px] rounded-br-[1px] rounded-bl-[1px]"></div>
      <div className="relative z-10 max-w-7xl mx-auto p-4 md:p-6 lg:p-8 flex flex-col gap-6">

        <TopNav />

        {/* HEADER */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-border/50 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-2 w-2 rounded-full bg-primary animate-pulse box-glow"></div>
              <span className="font-mono text-xs text-primary tracking-widest uppercase">Deep Space Network Online</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tighter uppercase text-glow">Exoplanet <span className="font-light text-muted-foreground">Classifier</span></h1>
          </div>
          <div className="font-mono text-xs text-muted-foreground text-right flex flex-col items-end">
            <span>MODEL: CNN_TRANSIT_DETECT</span>
            <span>DATASET: KEPLER / TESS</span>
            <span className="text-primary mt-1">STATUS: OPERATIONAL</span>
          </div>
        </header>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* LEFT COLUMN: Data Sources */}
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="flex-shrink-0">
              <SampleSelector
                samples={samples}
                customSamples={customUploads}
                loading={loadingSamples}
                activeId={activeSampleId}
                onAnalyze={handleAnalyze}
                disabled={analyzing}
              />
            </div>
            {samplesError && (
              <Alert variant="destructive" className="bg-destructive/10 border-destructive/30">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="font-mono text-xs ml-2">{samplesError}</AlertDescription>
              </Alert>
            )}
            
            <Separator className="bg-border/50" />
            
            <UploadCSV onUpload={predictCustom} disabled={analyzing} />
          </div>

          {/* CENTER COLUMN: Analysis & Visualization */}
          <div className="lg:col-span-6 flex flex-col gap-6 min-h-[600px]">
            <ClassificationResult 
              prediction={prediction} 
              loading={analyzing} 
              actualLabel={actualLabel}
            />
            
            {predictionError && (
              <Alert variant="destructive" className="bg-destructive/10 border-destructive/30">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="font-mono text-xs ml-2">{predictionError}</AlertDescription>
              </Alert>
            )}

            <div className="flex-1 min-h-[300px]">
              <LightCurveChart data={activeFlux} loading={analyzing} />
            </div>

            <PredictionFeatures prediction={prediction} />
          </div>

          {/* RIGHT COLUMN: Intel & Maps */}
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="h-[200px] flex-shrink-0">
              <StarMap activeSampleId={activeSampleId} />
            </div>
            
            <SpaceFacts />
            
            <EducationalPanel />
          </div>

        </div>

      </div>
    </div>
  );
}
