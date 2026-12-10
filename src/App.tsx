import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { LogoMark } from './components/Logo';
import { useNoesis } from './store/useNoesis';
import { setSoundEnabled } from './lib/audio';
import { getDeviceKey } from './lib/crypto';
import Home from './screens/Home';
import Play from './screens/Play';
import Results from './screens/Results';
import Mind from './screens/Mind';
import Arena from './screens/Arena';
import ArenaPlay from './screens/ArenaPlay';
import Settings from './screens/Settings';
import Science from './screens/Science';

function Splash() {
  return (
    <div style={{ height: '100dvh', display: 'grid', placeItems: 'center' }}>
      <div style={{ animation: 'pulse 1.6s ease-in-out infinite' }}>
        <LogoMark size={56} />
      </div>
    </div>
  );
}

export default function App() {
  const hydrated = useNoesis((s) => s.hydrated);
  const settings = useNoesis((s) => s.settings);

  useEffect(() => {
    setSoundEnabled(settings.sound);
    document.documentElement.lang = settings.lang === 'pt' ? 'pt-BR' : 'en';
    document.documentElement.classList.toggle('reduce-motion', settings.reducedMotion);
  }, [settings]);

  useEffect(() => {
    // Guest-first: the device key pair is generated on the very first visit.
    void getDeviceKey().catch(() => undefined);
  }, []);

  if (!hydrated) return <Splash />;

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="play" element={<Play />} />
          <Route path="results" element={<Results />} />
          <Route path="mind" element={<Mind />} />
          <Route path="arena" element={<Arena />} />
          <Route path="arena/:slug" element={<ArenaPlay />} />
          <Route path="settings" element={<Settings />} />
          <Route path="science" element={<Science />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
