import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Design, DesignElement, Size } from '../../shared/types';

/**
 * PRESENTATION — client Model: the design currently being edited, with its Undo/Redo history.
 * Views (design canvas, properties panel, 3D preview, try-on, subtotal) all read it from here.
 */

/** The design is held for the browser session only (UC-03 postcondition) — sessionStorage, no "Save design". */
const KEY = 'ffm.design';
export const HISTORY_LIMIT = 20; // FR-26

interface History {
  past: DesignElement[][];
  future: DesignElement[][];
  lastKey?: string;
  lastAt?: number;
}

interface DesignValue {
  design: Design | null;
  startDesign: (garmentId: string, colourId: string, size: Size) => void;
  commit: (elements: DesignElement[], coalesceKey?: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  setSize: (size: Size) => void;
  discard: () => void;
}

const DesignContext = createContext<DesignValue | null>(null);

function load(): Design | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

export function DesignProvider({ children }: { children: ReactNode }) {
  const [design, setDesign] = useState<Design | null>(load);
  const [history, setHistory] = useState<History>({ past: [], future: [] });
  const designRef = useRef(design);
  designRef.current = design;

  useEffect(() => {
    try {
      if (design) sessionStorage.setItem(KEY, JSON.stringify(design));
      else sessionStorage.removeItem(KEY);
    } catch {
      /* quota exceeded: the design stays in memory for this tab */
    }
  }, [design]);

  const startDesign = useCallback((garmentId: string, colourId: string, size: Size) => {
    setDesign({ garmentId, colourId, size, elements: [] });
    setHistory({ past: [], future: [] });
  }, []);

  const commit = useCallback((elements: DesignElement[], coalesceKey?: string) => {
    const current = designRef.current;
    if (!current) return;
    const now = Date.now();
    setHistory((h) => {
      // Consecutive edits of the same field within 1s (e.g. typing) count as one change.
      if (coalesceKey && h.lastKey === coalesceKey && h.lastAt && now - h.lastAt < 1000) {
        return { ...h, lastAt: now, future: [] };
      }
      return { past: [...h.past, current.elements].slice(-HISTORY_LIMIT), future: [], lastKey: coalesceKey, lastAt: now };
    });
    setDesign({ ...current, elements });
  }, []);

  const undo = useCallback(() => {
    const current = designRef.current;
    setHistory((h) => {
      if (!h.past.length || !current) return h;
      const prev = h.past[h.past.length - 1];
      setDesign({ ...current, elements: prev });
      return { past: h.past.slice(0, -1), future: [current.elements, ...h.future].slice(0, HISTORY_LIMIT) };
    });
  }, []);

  const redo = useCallback(() => {
    const current = designRef.current;
    setHistory((h) => {
      if (!h.future.length || !current) return h;
      const [next, ...rest] = h.future;
      setDesign({ ...current, elements: next });
      return { past: [...h.past, current.elements].slice(-HISTORY_LIMIT), future: rest };
    });
  }, []);

  const setSize = useCallback((size: Size) => setDesign((d) => (d ? { ...d, size } : d)), []);
  const discard = useCallback(() => {
    setDesign(null);
    setHistory({ past: [], future: [] });
  }, []);

  return (
    <DesignContext.Provider
      value={{ design, startDesign, commit, undo, redo, canUndo: history.past.length > 0, canRedo: history.future.length > 0, setSize, discard }}
    >
      {children}
    </DesignContext.Provider>
  );
}

export function useDesign() {
  const ctx = useContext(DesignContext);
  if (!ctx) throw new Error('useDesign must be used inside DesignProvider');
  return ctx;
}

// Pending "Add to cart" for a guest who is sent to sign in / register (FR-09, FR-35, FR-46).
const PENDING_KEY = 'ffm.pendingAdd';
export interface PendingAdd {
  returnTo: string;
  createdAt: number;
}
export function setPendingAdd(p: PendingAdd | null) {
  if (p) sessionStorage.setItem(PENDING_KEY, JSON.stringify(p));
  else sessionStorage.removeItem(PENDING_KEY);
}
export function getPendingAdd(): PendingAdd | null {
  try {
    return JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null');
  } catch {
    return null;
  }
}
