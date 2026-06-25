import { createContext, useContext, ReactNode } from "react";
import { useExoplanet } from "@/hooks/use-exoplanet";

type ExoplanetContextType = ReturnType<typeof useExoplanet>;

const ExoplanetContext = createContext<ExoplanetContextType | null>(null);

export function ExoplanetProvider({ children }: { children: ReactNode }) {
  const value = useExoplanet();
  return <ExoplanetContext.Provider value={value}>{children}</ExoplanetContext.Provider>;
}

export function useExoplanetContext() {
  const ctx = useContext(ExoplanetContext);
  if (!ctx) {
    throw new Error("useExoplanetContext must be used within an ExoplanetProvider");
  }
  return ctx;
}
