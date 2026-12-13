import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router';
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
import Auth from './screens/Auth';
import AuthCallback from './screens/AuthCallback';
import Profile, { MyProfile } from './screens/Profile';
import EditProfile from './screens/EditProfile';
import CognitiveQuiz from './screens/CognitiveQuiz';
import Friends from './screens/Friends';
import Ranking from './screens/Ranking';
import Streak from './screens/Streak';
import Ranks from './screens/Ranks';
import Shop from './screens/Shop';
import Legal from './screens/Legal';
import { useAuth } from './store/useAuth';
import { API_URL, cloudAvailable } from './lib/api';
import { startAutoSync, watchAccount } from './lib/sync';
import { AppUpdate } from './components/AppInstall';
import { refreshMe } from './lib/social';
import { CelebrationLayer } from './components/CelebrationLayer';

function Splash() {
  return (
    <div style={{ height: '100dvh', display: 'grid', placeItems: 'center' }}>
      <div style={{ animation: 'pulse 1.6s ease-in-out infinite' }}>
        <LogoMark size={56} />
      </div>
    </div>
  );
}

/**
 * Keeps the signed-in account fresh and in sync on every device, with no button: changes
 * are pushed right after they happen and other devices' changes are pulled automatically.
 */
function CloudSync() {
  const token = useAuth((s) => s.token);

  useEffect(() => {
    // Wake a sleeping free-tier server early, before the person needs it.
    if (cloudAvailable()) void fetch(`${API_URL}/api/v1/health`).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!token || !cloudAvailable()) return;
    void refreshMe().catch(() => undefined);
    const id = setInterval(() => void refreshMe().catch(() => undefined), 120_000);
    return () => clearInterval(id);
  }, [token]);

  // Sign-in shows the account's progress; sign-out brings the guest progress back.
  useEffect(() => watchAccount(), []);

  useEffect(() => {
    if (!token || !cloudAvailable()) return;
    return startAutoSync();
  }, [token]);

  return null;
}

/** "New version ready" bar, kept out of the way while a game is being played. */
function UpdateBar() {
  const { pathname } = useLocation();
  return <AppUpdate hidden={pathname === '/play' || pathname.startsWith('/arena/')} />;
}

/**
 * Gives each page its own tab title ("Loja · Noesis") from the page heading, so tabs,
 * history and search results say where you are. The home page keeps the full name.
 */
function PageTitle() {
  const { pathname } = useLocation();
  const lang = useNoesis((s) => s.settings.lang);
  useEffect(() => {
    const base =
      lang === 'pt' ? 'Noesis — Bateria cognitiva diária' : 'Noesis — Daily Cognitive Battery';
    const apply = () => {
      const h = document.querySelector('main h1, #root h1')?.textContent?.trim();
      document.title = pathname === '/' || !h ? base : `${h} · Noesis`;
    };
    apply();
    // Pages that load data render their heading a moment later.
    const ids = [250, 1200].map((ms) => window.setTimeout(apply, ms));
    return () => ids.forEach(clearTimeout);
  }, [pathname, lang]);
  return null;
}

export default function App() {
  const hydrated = useNoesis((s) => s.hydrated);
  const settings = useNoesis((s) => s.settings);

  useEffect(() => {
    setSoundEnabled(settings.sound);
    document.documentElement.lang = settings.lang === 'pt' ? 'pt-BR' : 'en';
    // Older imports may lack the field; default to the full experience.
    const motion = settings.motion ?? 'full';
    const root = document.documentElement.classList;
    root.toggle('motion-full', motion === 'full');
    root.toggle('motion-calm', motion === 'calm');
    root.toggle('reduce-motion', motion === 'off');
  }, [settings]);

  useEffect(() => {
    // Guest-first: the device key pair is generated on the very first visit.
    void getDeviceKey().catch(() => undefined);
  }, []);

  if (!hydrated) return <Splash />;

  return (
    <BrowserRouter>
      <CloudSync />
      <PageTitle />
      <UpdateBar />
      <CelebrationLayer />
      <Routes>
        <Route path="login" element={<Auth mode="login" />} />
        <Route path="signup" element={<Auth mode="signup" />} />
        <Route path="auth/callback" element={<AuthCallback />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="play" element={<Play />} />
          <Route path="results" element={<Results />} />
          <Route path="mind" element={<Mind />} />
          <Route path="arena" element={<Arena />} />
          <Route path="arena/:slug" element={<ArenaPlay />} />
          <Route path="settings" element={<Settings />} />
          <Route path="science" element={<Science />} />
          <Route path="ranking" element={<Ranking />} />
          <Route path="streak" element={<Streak />} />
          <Route path="ranks" element={<Ranks />} />
          <Route path="shop" element={<Shop />} />
          <Route path="privacy" element={<Legal doc="privacy" />} />
          <Route path="terms" element={<Legal doc="terms" />} />
          <Route path="privacidade" element={<Legal doc="privacy" />} />
          <Route path="termos" element={<Legal doc="terms" />} />
          <Route path="friends" element={<Friends />} />
          <Route path="profile" element={<MyProfile />} />
          <Route path="profile/edit" element={<EditProfile />} />
          <Route path="profile/quiz" element={<CognitiveQuiz />} />
          <Route path="u/:username" element={<Profile />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
