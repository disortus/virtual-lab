import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Shared requestAnimationFrame playback timer for time-based physics stages.
 */
export function useSimulationTimer({ duration, enabled = true, resetDeps = [] }) {
  const [elapsedTime, setElapsedTime] = useState(0);
  const [running, setRunning] = useState(false);
  const rafRef = useRef(null);

  useEffect(() => {
    setRunning(false);
    setElapsedTime(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resetDeps);

  useEffect(() => {
    if (!running || !enabled) return undefined;
    let last = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      setElapsedTime((prev) => {
        const next = Math.min(duration, prev + dt);
        if (next >= duration) {
          setRunning(false);
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [running, enabled, duration]);

  const playPause = useCallback(() => {
    if (!enabled) return;
    if (duration > 0 && elapsedTime >= duration) {
      setElapsedTime(0);
      setRunning(true);
    } else {
      setRunning((prev) => !prev);
    }
  }, [enabled, duration, elapsedTime]);

  const reset = useCallback(() => {
    setRunning(false);
    setElapsedTime(0);
  }, []);

  return { elapsedTime, running, playPause, reset };
}
