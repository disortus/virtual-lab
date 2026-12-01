import { useCallback, useEffect, useRef, useState } from 'react';
import { isDuplicateMeasurement, tryAddMeasurement } from '../utils/measurements.js';

const INITIAL_RESEARCH = {
  phase: 'explore',
  hypothesisId: '',
  hypothesisLabel: '',
  hypothesisReasoning: '',
  measurements: [],
  conclusion: '',
};

function loadResearch(experimentId) {
  try {
    const raw = localStorage.getItem(`vsl_research_${experimentId}`);
    if (!raw) return { ...INITIAL_RESEARCH };
    const parsed = JSON.parse(raw);
    return { ...INITIAL_RESEARCH, ...parsed };
  } catch {
    return { ...INITIAL_RESEARCH };
  }
}

export function useResearchState(experimentId) {
  const [research, setResearch] = useState(() => loadResearch(experimentId));
  const researchRef = useRef(research);
  researchRef.current = research;

  useEffect(() => {
    const loaded = loadResearch(experimentId);
    researchRef.current = loaded;
    setResearch(loaded);
  }, [experimentId]);

  useEffect(() => {
    try {
      localStorage.setItem(`vsl_research_${experimentId}`, JSON.stringify(research));
    } catch {
      // Ignore storage quota errors safely
    }
  }, [experimentId, research]);

  const setPhase = useCallback((phase) => {
    setResearch((prev) => ({ ...prev, phase }));
  }, []);

  const setHypothesis = useCallback((hypothesisId, hypothesisLabel, hypothesisReasoning) => {
    setResearch((prev) => ({
      ...prev,
      hypothesisId: hypothesisId ?? prev.hypothesisId,
      hypothesisLabel: hypothesisLabel ?? prev.hypothesisLabel,
      hypothesisReasoning: hypothesisReasoning ?? prev.hypothesisReasoning,
    }));
  }, []);

  const addMeasurement = useCallback(
    (measurement) => {
      if (isDuplicateMeasurement(researchRef.current.measurements, experimentId, measurement?.parameters)) {
        return { added: false, duplicate: true };
      }

      let outcome = { added: false, duplicate: false };
      setResearch((prev) => {
        const res = tryAddMeasurement(prev.measurements, experimentId, measurement);
        outcome = { added: res.added, duplicate: res.duplicate };
        if (!res.added) return prev;
        const next = { ...prev, measurements: res.measurements };
        researchRef.current = next;
        return next;
      });
      return outcome;
    },
    [experimentId]
  );

  const removeMeasurement = useCallback((id) => {
    setResearch((prev) => {
      const next = {
        ...prev,
        measurements: prev.measurements.filter((m) => m.id !== id),
      };
      researchRef.current = next;
      return next;
    });
  }, []);

  const clearMeasurements = useCallback(() => {
    setResearch((prev) => {
      const next = { ...prev, measurements: [] };
      researchRef.current = next;
      return next;
    });
  }, []);

  const setConclusion = useCallback((conclusion) => {
    setResearch((prev) => ({ ...prev, conclusion }));
  }, []);

  const resetResearch = useCallback(() => {
    const resetState = { ...INITIAL_RESEARCH };
    researchRef.current = resetState;
    setResearch(resetState);
  }, []);

  return {
    research,
    setPhase,
    setHypothesis,
    addMeasurement,
    removeMeasurement,
    clearMeasurements,
    setConclusion,
    resetResearch,
  };
}
