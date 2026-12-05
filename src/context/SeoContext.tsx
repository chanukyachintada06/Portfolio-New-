import React, { createContext, useContext, useMemo, useState } from 'react';

export interface RouteSeoOverride {
  title?: string;
  description?: string;
  keywords?: string[];
  ogImage?: string | null;
  canonicalUrl?: string | null;
  type?: 'website' | 'article';
  publishedAt?: string | null;
  updatedAt?: string | null;
  tags?: string[];
  authorName?: string;
}

interface SeoContextValue {
  routeSeoOverride: RouteSeoOverride | null;
  setRouteSeoOverride: React.Dispatch<React.SetStateAction<RouteSeoOverride | null>>;
}

const SeoContext = createContext<SeoContextValue | null>(null);

export function SeoProvider({ children }: { children: React.ReactNode }) {
  const [routeSeoOverride, setRouteSeoOverride] = useState<RouteSeoOverride | null>(null);

  const value = useMemo(
    () => ({
      routeSeoOverride,
      setRouteSeoOverride,
    }),
    [routeSeoOverride]
  );

  return <SeoContext.Provider value={value}>{children}</SeoContext.Provider>;
}

export function useSeo() {
  const ctx = useContext(SeoContext);
  if (!ctx) {
    throw new Error('useSeo must be used within SeoProvider');
  }
  return ctx;
}
