import { useEffect } from 'react';

import { programFinished, usePlan, useProgramStore } from '@/state/program';

/** Notes the moment the program in use is finished, so Lifetime stats can count it after you switch programs. */
export function useRecordFinished() {
  const { weeks } = usePlan();
  const programId = useProgramStore((s) => s.programId);
  const completed = useProgramStore((s) => s.completed);
  const finished = useProgramStore((s) => s.finished);
  const done = programFinished(weeks.map((w) => w.days.length), completed);
  useEffect(() => {
    if (done && !finished[programId]) useProgramStore.getState().markFinished(programId, Date.now());
  }, [done, finished, programId]);
}
