import { useState, useEffect, useRef, useCallback } from "react";

export type Sample = {
  id: string;
  trueLabel: "Exoplanet" | "Non-Exoplanet";
  flux: number[];
};

export type PredictionFeature = {
  value: number;
  maxValue: number;
  score: number;
  description: string;
  direction: "exo" | "neutral";
};

export type PredictionResult = {
  label: "Exoplanet" | "Non-Exoplanet";
  confidence: number;
  probability: number;
  flux: number[];
  features?: {
    features: Record<string, PredictionFeature>;
    overallScore: number;
    topContributingFeatures: {
      key: string;
      name: string;
      score: number;
      value: number;
    }[];
  };
};

export function useExoplanet() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [loadingSamples, setLoadingSamples] = useState(true);
  const [samplesError, setSamplesError] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [predictionError, setPredictionError] = useState<string | null>(null);

  // Active viewing state
  const [activeFlux, setActiveFlux] = useState<number[] | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  // Uploaded light curves added during the session
  const [customUploads, setCustomUploads] = useState<Sample[]>([]);
  const uploadCounterRef = useRef(0);

  const addCustomUpload = useCallback((flux: number[]) => {
    uploadCounterRef.current += 1;
    const id = `CUSTOM-${String(uploadCounterRef.current).padStart(3, "0")}`;
    const newSample: Sample = { id, trueLabel: "Non-Exoplanet", flux };
    setCustomUploads((prev) => [...prev, newSample]);
    return id;
  }, []);

  useEffect(() => {
    async function loadSamples() {
      try {
        const res = await fetch("/exo-api/samples");
        if (!res.ok) throw new Error("Failed to fetch samples");
        const data = await res.json();
        setSamples(data.samples || []);
      } catch (err: any) {
        setSamplesError(err.message || "Could not connect to deep space network");
      } finally {
        setLoadingSamples(false);
      }
    }
    loadSamples();
  }, []);

  const predictSample = async (id: string, fluxForPreview: number[]) => {
    setActiveSampleId(id);
    setActiveFlux(fluxForPreview);
    setAnalyzing(true);
    setPredictionError(null);
    setPrediction(null);

    try {
      const res = await fetch("/exo-api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Error ${res.status}: Failed to analyze`);
      }
      const data = await res.json();
      setPrediction(data);
      if (data.flux) setActiveFlux(data.flux);
    } catch (err: any) {
      setPredictionError(err.message || "Failed to analyze light curve");
    } finally {
      setAnalyzing(false);
    }
  };

  const predictCustom = async (flux: number[], existingId?: string) => {
    const uploadId = existingId || addCustomUpload(flux);
    setActiveSampleId(uploadId);
    setActiveFlux(flux);
    setAnalyzing(true);
    setPredictionError(null);
    setPrediction(null);

    try {
      const res = await fetch("/exo-api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flux }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Error ${res.status}: Failed to analyze`);
      }
      const data = await res.json();
      setPrediction(data);
      if (data.flux) setActiveFlux(data.flux);
    } catch (err: any) {
      setPredictionError(err.message || "Failed to analyze light curve");
    } finally {
      setAnalyzing(false);
    }
  };

  return {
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
    addCustomUpload,
  };
}
