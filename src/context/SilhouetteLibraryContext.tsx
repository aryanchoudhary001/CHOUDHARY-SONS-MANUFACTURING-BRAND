import React, { createContext, useContext, useMemo } from 'react';
import { DEFAULT_SILHOUETTE_LIBRARY } from '../lib/catalogLibraries';
import { SilhouetteItem } from '../types';

interface SilhouetteLibraryContextValue {
  silhouettes: SilhouetteItem[];
  getBySlug: (slug: string) => SilhouetteItem | undefined;
}

const defaultLookup = new Map<string, SilhouetteItem>(
  DEFAULT_SILHOUETTE_LIBRARY.map((item) => [item.slug, item])
);

const SilhouetteLibraryContext = createContext<SilhouetteLibraryContextValue>({
  silhouettes: DEFAULT_SILHOUETTE_LIBRARY,
  getBySlug: (slug: string) => defaultLookup.get(slug),
});

export const SilhouetteLibraryProvider: React.FC<{
  silhouettes: SilhouetteItem[];
  children: React.ReactNode;
}> = ({ silhouettes, children }) => {
  const value = useMemo<SilhouetteLibraryContextValue>(() => {
    const map = new Map<string, SilhouetteItem>();
    for (const item of silhouettes) {
      map.set(item.slug, item);
    }
    return {
      silhouettes,
      getBySlug: (slug: string) => map.get(slug),
    };
  }, [silhouettes]);

  return (
    <SilhouetteLibraryContext.Provider value={value}>
      {children}
    </SilhouetteLibraryContext.Provider>
  );
};

export function useSilhouetteLibrary(): SilhouetteLibraryContextValue {
  return useContext(SilhouetteLibraryContext);
}
