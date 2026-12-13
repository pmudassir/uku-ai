import { useSearchParams } from 'react-router-dom';
import { CalibrationPanel } from '../panels/CalibrationPanel';
import { RecordClipPanel } from '../panels/RecordClipPanel';
import { actions, useProgress } from '../progress/store';
import { TUNINGS, type TuningId } from '../music/tuning';
import { PageHead } from './common';

export function Settings() {
  const { settings } = useProgress();
  const [params] = useSearchParams();
  const recordLabel = params.get('record') ?? undefined;
  const resetAll = () => {
    if (window.confirm('Delete all practice history and lesson progress on this device? Your settings stay.')) actions.resetProgress();
  };
  return (
    <div>
      <PageHead title="Settings" back={{ to: '/', label: 'Home' }} />
      <div className="panel stack">
        <label className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
          <b>Tuning</b>
          <select value={settings.tuning} onChange={(e) => actions.updateSettings({ tuning: e.target.value as TuningId })}>
            {(Object.keys(TUNINGS) as TuningId[]).map((t) => <option key={t} value={t}>{TUNINGS[t].label}</option>)}
          </select>
          <span className="small muted">{TUNINGS[settings.tuning].description}</span>
        </label>
        <hr className="divider" />
        <label className="switch-row">
          <span><b>Left-handed</b><br /><span className="small muted">Mirror chord diagrams</span></span>
          <input type="checkbox" checked={settings.leftHanded} onChange={(e) => actions.updateSettings({ leftHanded: e.target.checked })} />
        </label>
        <label className="switch-row">
          <span><b>Metronome click</b><br /><span className="small muted">Turn off for a silent, visual-only beat if the click is picked up by the mic</span></span>
          <input type="checkbox" checked={settings.metronomeSound} onChange={(e) => actions.updateSettings({ metronomeSound: e.target.checked })} />
        </label>
        <label className="switch-row">
          <b>Daily practice goal</b>
          <select value={settings.dailyGoalMin} onChange={(e) => actions.updateSettings({ dailyGoalMin: Number(e.target.value) })}>
            {[5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </label>
      </div>

      <section className="section">
        <h2>Mic check</h2>
        <p className="muted" style={{ marginBottom: 12 }}>Helps in noisy rooms and with quiet or distant microphones, and makes timing feedback accurate on your device.</p>
        <CalibrationPanel />
      </section>

      <section className="section" id="record">
        <h2>Record a test clip</h2>
        <p className="muted" style={{ marginBottom: 12 }}>Chord not being recognised? Record what the mic hears so it can be checked against the recognizer.</p>
        <RecordClipPanel key={recordLabel} initialLabel={recordLabel} />
      </section>

      <section className="section panel stack">
        <h3>Your data</h3>
        <p className="small muted">Progress is stored only in this browser. Audio is analysed live and never recorded or uploaded.</p>
        <button type="button" className="btn" onClick={resetAll}>Reset progress</button>
      </section>
    </div>
  );
}
