import { useEffect, useState } from 'react';
import { useLiveEngine, usePracticeTimer } from '../audio/hooks';
import { LevelMeter } from '../components/LevelMeter';
import { MicGate } from '../components/MicGate';
import { PracticeFeedback } from '../components/PracticeFeedback';
import { TunerMeter } from '../components/TunerMeter';
import { actions, useProgress } from '../progress/store';
import { initialTuner, stepTuner, tunerMessage } from '../practice/tuner';

const NEEDS = { pitch: true };

export function TunerPanel({ onAllTuned }: { onAllTuned?: () => void }) {
  const { settings } = useProgress();
  const tuning = settings.tuning;
  const [target, setTarget] = useState<number | null>(null);
  const [state, reset] = useLiveEngine(initialTuner, (s, f) => stepTuner(s, f, tuning, target), NEEDS, (prev, next) => {
    if (next.tuned.every(Boolean) && !prev.tuned.every(Boolean)) onAllTuned?.();
  });
  usePracticeTimer(actions.addPracticeSeconds);
  useEffect(() => {
    reset(initialTuner);
  }, [tuning, reset]);

  const allTuned = state.tuned.every(Boolean);
  const msg = tunerMessage(state.reading, tuning);
  const tone = state.reading?.status === 'in-tune' && state.reading.held ? 'good' : state.reading && state.reading.status !== 'in-tune' ? 'try' : 'neutral';

  return (
    <MicGate>
      <div className="stack">
        <div className="panel">
          <TunerMeter reading={state.reading} tuning={tuning} target={target} onTarget={setTarget} tuned={state.tuned} />
        </div>
        {allTuned ? (
          <PracticeFeedback tone="good" headline="All four strings are in tune!" hint="Your ukulele is ready to play. Strings drift, so tune again whenever you start a session." />
        ) : (
          <PracticeFeedback tone={tone} headline={msg.headline} hint={msg.hint} />
        )}
        <LevelMeter />
        {settings.tuning === 'standard' && (
          <p className="small muted">Using standard tuning (G4 C4 E4 A4). Have a low-G string? Change it in Settings.</p>
        )}
      </div>
    </MicGate>
  );
}
