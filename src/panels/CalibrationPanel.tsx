import { useEffect, useRef } from 'react';
import { resumeAudio } from '../audio/context';
import { audioEngine } from '../audio/engine';
import { useLiveEngine } from '../audio/hooks';
import { Metronome } from '../audio/metronome';
import { LevelMeter } from '../components/LevelMeter';
import { MicGate } from '../components/MicGate';
import { PracticeFeedback } from '../components/PracticeFeedback';
import type { AnalysisFrame } from '../dsp/analyzer';
import { computeGate, computeLatency } from '../practice/calibration';
import { actions, progressStore, useProgress } from '../progress/store';

const QUIET_SEC = 2.5;
const STRUM_SEC = 6;
const CLICK_BPM = 80;
const COUNT_IN = 4;
const CLICKS = 8;

type Phase = 'intro' | 'quiet' | 'strum' | 'latency' | 'done';
interface Cal {
  phase: Phase;
  t0: number;
  quiet: number[];
  strumOnsets: number[];
  strumLevels: number[];
  clicks: number[];
  latOnsets: number[];
  countInOnsets: number;
}
const initial: Cal = { phase: 'intro', t0: 0, quiet: [], strumOnsets: [], strumLevels: [], clicks: [], latOnsets: [], countInOnsets: 0 };

function step(s: Cal, f: AnalysisFrame): Cal {
  switch (s.phase) {
    case 'quiet':
      if (!s.t0) return { ...s, t0: f.time };
      return f.time - s.t0 < QUIET_SEC ? { ...s, quiet: [...s.quiet, f.levelDb] } : { ...s, phase: 'strum', t0: f.time };
    case 'strum': {
      const strumOnsets = f.onset !== null ? [...s.strumOnsets, f.onset] : s.strumOnsets;
      const ringing = strumOnsets.some((o) => f.time > o + 0.05 && f.time < o + 0.3);
      const next = { ...s, strumOnsets, strumLevels: ringing ? [...s.strumLevels, f.levelDb] : s.strumLevels };
      return f.time - s.t0 > STRUM_SEC ? { ...next, phase: 'latency' } : next;
    }
    case 'latency': {
      if (!s.clicks.length || f.onset === null) return s.clicks.length && f.time > s.clicks.at(-1)! + 0.6 ? { ...s, phase: 'done' } : s;
      return f.onset < s.clicks[0]! - 0.15 ? { ...s, countInOnsets: s.countInOnsets + 1 } : { ...s, latOnsets: [...s.latOnsets, f.onset] };
    }
    default:
      return s;
  }
}

/** Mic check: learn the room's noise, the learner's playing level, and the click→strum latency. */
export function CalibrationPanel() {
  const { settings } = useProgress();
  const metronome = useRef<Metronome | null>(null);
  const [state, reset] = useLiveEngine(initial, step, {});

  // Calibrate against the adaptive gate, not a possibly-wrong old calibration.
  useEffect(() => {
    if (state.phase === 'quiet') audioEngine.setCalibratedGate(undefined);
  }, [state.phase]);

  // Entering the latency phase: schedule a count-in and 8 clicks on the audio clock.
  useEffect(() => {
    if (state.phase !== 'latency' || state.clicks.length) return;
    void resumeAudio().then((ctx) => {
      const beat = 60 / CLICK_BPM;
      const startAt = ctx.currentTime + 0.4;
      metronome.current ??= new Metronome(ctx);
      metronome.current.start({ bpm: CLICK_BPM, beatsPerBar: 4, startAt, audible: true });
      reset({ ...state, clicks: Array.from({ length: CLICKS }, (_, i) => startAt + (COUNT_IN + i) * beat) });
    });
  }, [state, reset]);

  useEffect(() => {
    if (state.phase === 'done') metronome.current?.stop();
  }, [state.phase]);
  useEffect(() => () => {
    metronome.current?.stop();
    // Leaving mid-check: restore whatever calibration is saved.
    audioEngine.setCalibratedGate(progressStore.get().settings.calibration?.gateDb);
  }, []);

  const gate = computeGate(state.quiet, state.strumLevels);
  const latency = computeLatency(state.clicks, state.latOnsets);

  const save = () => {
    if (!gate.ok) return;
    const latencyMs = latency !== null ? Math.round(latency * 1000) : settings.calibration?.latencyMs ?? 60;
    actions.updateSettings({ calibration: { gateDb: gate.gateDb, latencyMs, at: Date.now() } });
    audioEngine.setCalibratedGate(gate.gateDb);
    reset(initial);
  };

  return (
    <MicGate>
      <div className="stack">
        {state.phase === 'intro' && (
          <div className="panel stack">
            <p>Three quick steps (about 15 seconds) so I can tell your playing apart from the room and keep your timing honest.</p>
            <ol className="muted" style={{ margin: 0, paddingLeft: 20 }}>
              <li>Stay quiet for a moment.</li>
              <li>Strum normally, a few times.</li>
              <li>Strum along with 8 clicks (after 4 count-in clicks).</li>
            </ol>
            {settings.calibration && (
              <p className="small muted tabular">
                Current: gate {settings.calibration.gateDb.toFixed(0)} dB · latency {settings.calibration.latencyMs} ms
              </p>
            )}
            <button type="button" className="btn primary" onClick={() => reset({ ...initial, phase: 'quiet' })}>Start mic check</button>
          </div>
        )}
        {state.phase === 'quiet' && <PracticeFeedback tone="neutral" headline="1 · Stay quiet…" hint="Listening to your room’s background sound." />}
        {state.phase === 'strum' && (
          <PracticeFeedback tone="neutral" headline="2 · Now strum a few times" hint={`Play like you normally would. Strums heard: ${state.strumOnsets.length}`} />
        )}
        {state.phase === 'latency' && (
          <PracticeFeedback tone="neutral" headline="3 · Strum along with the clicks" hint={`Wait for the 4 count-in clicks, then strum on each of the next 8. Heard: ${state.latOnsets.length}`} />
        )}
        {state.phase === 'done' && (
          <div className="stack">
            {gate.ok ? (
              <PracticeFeedback
                tone="good"
                headline="Mic check complete"
                hint={`Room ${gate.floorDb.toFixed(0)} dB, playing ${gate.playDb.toFixed(0)} dB: plenty of headroom. ${latency !== null ? `Timing delay ${Math.round(latency * 1000)} ms.` : 'I couldn’t match enough strums to the clicks, so I’ll keep the previous timing setting.'}`}
              />
            ) : (
              <PracticeFeedback
                tone="try"
                headline={gate.reason === 'no-strums' ? 'I didn’t hear any strums' : 'Your playing is too close to the room noise'}
                hint="Move closer to the microphone (about an arm’s length or less), or find a quieter spot, then run the check again."
              />
            )}
            {state.countInOnsets >= 3 && (
              <p className="small muted">I heard the count-in clicks through the mic, so your speaker is loud enough to bleed in. Headphones will make timing feedback more accurate.</p>
            )}
            <div className="row">
              {gate.ok && <button type="button" className="btn primary" onClick={save}>Save</button>}
              <button type="button" className="btn" onClick={() => reset({ ...initial, phase: 'quiet' })}>Run again</button>
            </div>
          </div>
        )}
        <LevelMeter />
      </div>
    </MicGate>
  );
}
