import { useState, useEffect } from "react";

export type UniverseStar = {
  id: string;
  trueLabel: "Exoplanet" | "Non-Exoplanet";
  ra: number;
  dec: number;
  distanceLy: number;
};

export type UniverseField = {
  name: string;
  constellation: string;
  raCenter: number;
  decCenter: number;
  radiusDeg: number;
  starCount: number;
  exoplanetCount: number;
  note: string;
};

export function useUniverse() {
  const [stars, setStars] = useState<UniverseStar[]>([]);
  const [field, setField] = useState<UniverseField | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/exo-api/universe");
        if (!res.ok) throw new Error("Failed to fetch star catalog");
        const data = await res.json();
        if (!cancelled) {
          setStars(data.stars || []);
          setField(data.field || null);
        }
      } catch (err: any) {
        if (!cancelled) setError(err.message || "Could not connect to deep space network");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { stars, field, loading, error };
}
