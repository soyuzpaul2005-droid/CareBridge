"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

// The "Load Hackathon Demo" button sits in the header, but the work happens
// in the dashboard, which owns the hospital, patient and briefing state. The
// dashboard registers a handler here; the header calls it.

type Handler = () => Promise<void>;

interface DemoControlValue {
  /** A dashboard is on the page to run the demo. */
  available: boolean;
  loading: boolean;
  load: () => void;
  register: (handler: Handler) => () => void;
}

const DemoControlContext = createContext<DemoControlValue | null>(null);

export function DemoControlProvider({ children }: { children: ReactNode }) {
  const handler = useRef<Handler | null>(null);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(false);

  const register = useCallback((next: Handler) => {
    handler.current = next;
    setAvailable(true);
    return () => {
      if (handler.current !== next) return;
      handler.current = null;
      setAvailable(false);
    };
  }, []);

  const load = useCallback(() => {
    const run = handler.current;
    if (!run) return;
    setLoading(true);
    // The handler shows its own errors on the page.
    run().finally(() => setLoading(false));
  }, []);

  const value = useMemo(() => ({ available, loading, load, register }), [available, loading, load, register]);
  return <DemoControlContext.Provider value={value}>{children}</DemoControlContext.Provider>;
}

function useDemoControlContext(): DemoControlValue {
  const ctx = useContext(DemoControlContext);
  if (!ctx) throw new Error("Demo control must be used inside <DemoControlProvider>");
  return ctx;
}

/** For the header button. */
export function useDemoControl(): Pick<DemoControlValue, "available" | "loading" | "load"> {
  const { available, loading, load } = useDemoControlContext();
  return { available, loading, load };
}

/** For the dashboard: runs `handler`, always the latest one, when the header button is pressed. */
export function useHackathonDemoHandler(handler: Handler): void {
  const { register } = useDemoControlContext();
  const onLoad = useEffectEvent(handler);
  useEffect(() => register(() => onLoad()), [register]);
}
