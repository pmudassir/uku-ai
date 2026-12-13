import { useEffect } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { audioEngine } from './audio/engine';
import { BrandMark, HomeIcon, LearnIcon, PracticeIcon, ProgressIcon, SongsIcon } from './components/Icons';
import { useProgress } from './progress/store';
import { Home } from './screens/Home';
import { LessonScreen, Learn } from './screens/Learn';
import { NotFound } from './screens/NotFound';
import { ChordScreen, ChordsScreen, PracticeHub, StrumScreen, SwitchScreen, TunerScreen } from './screens/Practice';
import { Progress } from './screens/Progress';
import { Settings } from './screens/Settings';
import { SongScreen, Songs } from './screens/Songs';

const NAV = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/learn', label: 'Learn', icon: LearnIcon },
  { to: '/songs', label: 'Songs', icon: SongsIcon },
  { to: '/practice', label: 'Practice', icon: PracticeIcon },
  { to: '/progress', label: 'Progress', icon: ProgressIcon },
];

export function App() {
  const { settings } = useProgress();
  const { pathname } = useLocation();
  useEffect(() => {
    audioEngine.setCalibratedGate(settings.calibration?.gateDb);
  }, [settings.calibration]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <NavLink to="/" className="brand" aria-label="UkuCoach home"><BrandMark /> UkuCoach</NavLink>
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon /> {label}
          </NavLink>
        ))}
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/learn/:lessonId" element={<LessonScreen />} />
          <Route path="/songs" element={<Songs />} />
          <Route path="/songs/:songId" element={<SongScreen />} />
          <Route path="/practice" element={<PracticeHub />} />
          <Route path="/practice/tuner" element={<TunerScreen />} />
          <Route path="/practice/chords" element={<ChordsScreen />} />
          <Route path="/practice/chords/:chordId" element={<ChordScreen />} />
          <Route path="/practice/switch" element={<SwitchScreen />} />
          <Route path="/practice/strum" element={<StrumScreen />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
