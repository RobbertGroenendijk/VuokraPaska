import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapView from './components/MapView.jsx';
import SearchBox from './components/SearchBox.jsx';
import ComplaintForm from './components/ComplaintForm.jsx';
import BuildingView from './components/BuildingView.jsx';
import FlagDialog from './components/FlagDialog.jsx';
import { groupBuildings } from './lib/buildings.js';
import { CATEGORIES, categoriesOf } from './lib/categories.js';
import * as backend from './lib/backend.js';
import { reverseGeocode } from './lib/geo.js';
import { getChoice, setChoice } from './lib/theme.js';
import { SAMPLE_REPORTS } from './lib/samples.js';

const SAMPLES_KEY = 'vuokrapaska:samples';
function readSamplesOn() {
  try {
    return localStorage.getItem(SAMPLES_KEY) !== '0';
  } catch {
    return true;
  }
}

function Sheet({ title, onClose, children, className = '' }) {
  return (
    <aside className={`sheet ${className}`} aria-label={title}>
      <header className="sheet-head">
        <h1>{title}</h1>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </header>
      <div className="sheet-body">{children}</div>
    </aside>
  );
}

function GoogleButton({ onError }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-google"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await backend.signInWithGoogle();
        } catch (e) {
          onError(e.message);
          setBusy(false);
        }
      }}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {busy ? 'Opening Google…' : 'Continue with Google'}
    </button>
  );
}

function SignIn({ onError }) {
  return (
    <div className="about">
      <p>Sign in to post a report. Reading reports doesn't need an account.</p>
      <GoogleButton onError={onError} />
      <p className="fine">
        Your name and email are never shown on reports. Your account only lets you delete your own reports later, and helps us
        stop spam.
      </p>
    </div>
  );
}

const THEMES = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

function Settings({ user, isAdmin, onSignOut, onError, samplesOn, onSamples }) {
  const [theme, setTheme] = useState(getChoice);
  return (
    <div className="about">
      <div className="setting setting-col">
        <strong>Appearance</strong>
        <div className="segmented" role="radiogroup" aria-label="Appearance">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={theme === t.id}
              className={theme === t.id ? 'is-on' : ''}
              onClick={() => {
                setChoice(t.id);
                setTheme(t.id);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <small>System follows your phone or computer's light/dark setting.</small>
      </div>

      <label className="switch-row setting">
        <span>
          <strong>Demo mode</strong>
          <small>
            {backend.isDemo
              ? 'On: reports are saved in this browser only. Nothing is shared or uploaded, and no sign-in is needed.'
              : 'Off: reports are shared with everyone. Posting needs a Google sign-in.'}
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={backend.isDemo}
          disabled={!backend.isConfigured}
          onChange={(e) => backend.setDemoMode(e.target.checked)}
        />
      </label>
      {!backend.isConfigured && <p className="fine">The shared server isn't connected yet, so only demo mode is available.</p>}

      {backend.isDemo && (
        <label className="switch-row setting">
          <span>
            <strong>Example reports</strong>
            <small>Show {SAMPLE_REPORTS.length} made-up reports around Helsinki, so the map isn't empty while testing.</small>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={samplesOn} onChange={(e) => onSamples(e.target.checked)} />
        </label>
      )}

      {backend.isLive && (
        <>
          <h3>Posting</h3>
          {user && !user.isAnonymous ? (
            <Account user={user} isAdmin={isAdmin} onSignOut={onSignOut} />
          ) : (
            <>
              <p>
                No account needed: you post anonymously. Your posts are linked to this browser, so you can delete them later from
                here (not from another phone or after clearing your browser data).
              </p>
              {isAdmin && <p className="admin-badge">Admin</p>}
            </>
          )}
          <p className="fine">
            Everyone can post up to {backend.MAX_POSTS_PER_YEAR} reports per 12 months. To prevent spam this is checked per browser and per
            internet connection; we store a scrambled code of your IP address, never the address itself.
          </p>
        </>
      )}
    </div>
  );
}

function Account({ user, isAdmin, onSignOut }) {
  return (
    <div>
      <div className="account-card">
        {user.avatar ? <img src={user.avatar} alt="" referrerPolicy="no-referrer" /> : <span className="avatar">{(user.name || user.email || '?')[0]}</span>}
        <div>
          <strong>{user.name || 'Signed in'}</strong>
          <small>{user.email}</small>
        </div>
        {isAdmin && <span className="admin-badge">Admin</span>}
      </div>
      <p className="fine">Only you can see this. Reports never show your name or email.</p>
      <button type="button" className="btn btn-ghost btn-block" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}

function About() {
  return (
    <div className="about">
      <p>
        <strong>VuokraPaska</strong> collects tenants' stories about rental homes in Helsinki: mould, pests, cold flats, leaks,
        noise, lost deposits. Before you sign a lease, check the map for the building.
      </p>
      <h3>How to add a report</h3>
      <ol>
        <li>Tap <strong>Report a problem</strong>{backend.isLive && ' and sign in with Google'}.</li>
        <li>Tap the building on the map, or search its address.</li>
        <li>Write what happened and add photos, video or a sound recording.</li>
      </ol>
      <h3>Keep it fair</h3>
      <p>
        Describe your own experience. Leave out names, contact details and faces of other people. Spot a post that breaks
        this? Open it and tap <strong>Report this post</strong>.
      </p>
      {!backend.isLive && (
        <div className="notice">
          <strong>Demo mode is on.</strong> Reports are saved in this browser only, so other people can't see them.
          {backend.isConfigured && ' You can switch it off in Settings (the ⚙︎ button).'}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [complaints, setComplaints] = useState([]);
  const [samplesOn, setSamplesOn] = useState(readSamplesOn);
  const [mode, setMode] = useState('browse'); // browse | placing | form | about | signin | account
  const [selectedId, setSelectedId] = useState(null);
  const [justPostedId, setJustPostedId] = useState(null); // outlined in the building view
  const [flagTarget, setFlagTarget] = useState(null); // post being reported
  const [remaining, setRemaining] = useState(null); // posts left this year (shared mode)
  const [flagged, setFlagged] = useState(() => backend.flaggedIds());
  const [draft, setDraft] = useState(null); // { latlng, address }
  const [filter, setFilter] = useState(null);
  const [flyTo, setFlyTo] = useState(null);
  const [toast, setToast] = useState('');
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const lookupId = useRef(0);

  const load = useCallback(() => {
    backend
      .listReports()
      .then(setComplaints)
      .catch((e) => setToast(backend.isLive ? `Couldn't load reports. ${e.message}` : "Couldn't open saved reports in this browser."));
  }, []);

  useEffect(() => {
    load();
    // Pick up new reports from others when coming back to the tab.
    const onVisible = () => document.visibilityState === 'visible' && backend.isLive && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  useEffect(
    () =>
      backend.watchUser((u) => {
        setUser(u);
        backend.checkAdmin(u).then(setIsAdmin);
        if (u) setMode((m) => (m === 'signin' ? 'placing' : m));
      }),
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // In demo mode, made-up example reports are added to the map (can be turned off in Settings).
  const reports = useMemo(() => (backend.isDemo && samplesOn ? [...complaints, ...SAMPLE_REPORTS] : complaints), [complaints, samplesOn]);
  const visible = useMemo(() => (filter ? reports.filter((c) => categoriesOf(c).includes(filter)) : reports), [reports, filter]);
  const selected = reports.find((c) => c.id === selectedId);
  // One pin per building; a building groups its reports by apartment.
  const buildings = useMemo(() => groupBuildings(visible), [visible]);
  const selectedBuilding = selected && buildings.find((b) => b.reports.some((r) => r.id === selected.id));

  function toggleSamples(on) {
    try {
      localStorage.setItem(SAMPLES_KEY, on ? '1' : '0');
    } catch {}
    setSamplesOn(on);
    if (!on && selected?.sample) setSelectedId(null);
  }

  const placeDraft = useCallback((latlng, knownAddress, { zoom, fly = true } = {}) => {
    const id = ++lookupId.current;
    setDraft({ latlng, address: knownAddress ?? null });
    setMode('form');
    if (fly) setFlyTo({ latlng, zoom, t: Date.now() });
    if (knownAddress == null) {
      reverseGeocode(latlng)
        .catch(() => '')
        .then((address) => id === lookupId.current && setDraft((d) => d && { ...d, address }));
    }
  }, []);

  async function startReport() {
    setSelectedId(null);
    setDraft(null);
    if (backend.isLive) {
      // Anonymous account is created here if needed; then check the yearly limit before letting people write.
      try {
        const left = await backend.postsRemaining();
        setRemaining(left);
        if (left <= 0) {
          setToast(`You've already posted ${backend.MAX_POSTS_PER_YEAR} reports in the last 12 months.`);
          return;
        }
      } catch (e) {
        setToast(e.message);
        return;
      }
    }
    setMode('placing');
  }

  function closePanel() {
    setMode('browse');
    setDraft(null);
    setSelectedId(null);
  }

  async function handleSubmit(report, onProgress) {
    const saved = await backend.createReport(report, onProgress);
    if (backend.isLive) setRemaining((n) => Math.max(0, (n ?? backend.MAX_POSTS_PER_YEAR) - 1));
    setComplaints((all) => [saved, ...all]);
    setDraft(null);
    setFilter(null);
    setMode('browse');
    setSelectedId(saved.id);
    setJustPostedId(saved.id);
    setFlyTo({ latlng: saved.latlng, t: Date.now() });
    setToast('Report posted');
  }

  async function handleDelete(report) {
    try {
      await backend.deleteReport(report);
      setComplaints((all) => all.filter((c) => c.id !== report.id));
      // Stay on the building if it still has other reports.
      const rest = selectedBuilding?.reports.filter((r) => r.id !== report.id) ?? [];
      setSelectedId(rest[0]?.id ?? null);
      setToast('Report deleted');
    } catch (e) {
      setToast(e.message);
    }
  }

  function handleFlag(report) {
    setFlagTarget(report); // in shared mode an anonymous account is created when the report is sent
  }

  async function sendFlag(reason) {
    await backend.flagReport(flagTarget.id, reason);
    setFlagged((s) => new Set(s).add(flagTarget.id));
    setFlagTarget(null);
    setToast('Thanks. The post will be checked.');
  }

  async function handleSignOut() {
    await backend.signOut();
    setMode('browse');
    setToast('Signed out');
  }

  function handleSearchPick(r) {
    if (mode === 'placing' || mode === 'form') placeDraft(r.latlng, r.label, { zoom: 18 });
    else setFlyTo({ latlng: r.latlng, zoom: 18, t: Date.now() });
  }

  function select(id) {
    const c = reports.find((x) => x.id === id);
    setMode('browse');
    setSelectedId(id);
    setJustPostedId(null);
    if (c) setFlyTo({ latlng: c.latlng, zoom: 17, t: Date.now() });
  }

  const panelOpen = ['form', 'about', 'signin', 'settings'].includes(mode) || (mode === 'browse' && selectedBuilding);
  const permissions = (c) => {
    const isOwn = Boolean(user && c.userId === user.id);
    // In demo mode the browser's own posts are yours (you can delete them); everything else can be reported.
    const ownDemo = backend.isDemo && !c.sample;
    return {
      isOwn,
      canDelete: !c.sample && (backend.isDemo || isOwn || isAdmin),
      canFlag: !isOwn && !ownDemo,
      flagged: flagged.has(c.id),
    };
  };

  return (
    <div className={`app${panelOpen ? ' has-panel' : ''}`}>
      <MapView
        buildings={buildings}
        selectedId={selectedId}
        placing={mode === 'placing' || mode === 'form'}
        draftLatLng={draft?.latlng}
        flyTo={flyTo}
        onPick={(ll) => placeDraft(ll)}
        onDraftMove={(ll) => placeDraft(ll, undefined, { fly: false })}
        onSelect={select}
      />

      <div className="top">
        <div className="topbar">
          <button type="button" className="brand" onClick={() => setMode('about')} aria-label="About VuokraPaska">
            <img src="./icon.svg" alt="" />
          </button>
          <SearchBox onPick={handleSearchPick} />
          <button type="button" className="account-btn" onClick={() => setMode('settings')} aria-label="Settings">
            {user?.avatar ? (
              <img src={user.avatar} alt="" referrerPolicy="no-referrer" />
            ) : user ? (
              <span className="avatar">{(user.name || user.email || '?')[0]}</span>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            )}
            {backend.isDemo && <span className="demo-dot" aria-hidden="true" />}
          </button>
        </div>
        {mode === 'browse' && (
          <div className="filters" role="toolbar" aria-label="Filter by problem">
            <button type="button" className={`filter${!filter ? ' is-on' : ''}`} onClick={() => setFilter(null)}>
              All <span className="count">{reports.length}</span>
            </button>
            {CATEGORIES.map((c) => {
              const n = reports.filter((x) => categoriesOf(x).includes(c.id)).length;
              return (
                <button
                  type="button"
                  key={c.id}
                  className={`filter${filter === c.id ? ' is-on' : ''}`}
                  style={{ '--cat': c.color }}
                  onClick={() => setFilter(filter === c.id ? null : c.id)}
                >
                  {c.emoji} {c.label}
                  {n > 0 && <span className="count">{n}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {mode === 'placing' && (
        <div className="placing-banner" role="status">
          <span>Tap the building on the map, or search its address</span>
          <button type="button" className="btn btn-small" onClick={closePanel}>
            Cancel
          </button>
        </div>
      )}

      {mode === 'browse' && !selectedBuilding && (
        <>
          {reports.length === 0 && (
            <div className="empty-card">
              <strong>No reports yet.</strong> Had a bad rental in Helsinki? Be the first to put it on the map.
            </div>
          )}
          <button type="button" className="fab" onClick={startReport}>
            <span aria-hidden="true">+</span> Report a problem
          </button>
        </>
      )}

      {mode === 'form' && draft && (
        <Sheet title="New report" onClose={closePanel}>
          <ComplaintForm latlng={draft.latlng} suggestedAddress={draft.address} onSubmit={handleSubmit} onCancel={closePanel} remaining={backend.isLive ? remaining : null} />
        </Sheet>
      )}

      {mode === 'browse' && selectedBuilding && (
        <Sheet title={selectedBuilding.reports.length === 1 ? 'Report' : 'Building'} onClose={closePanel} className="sheet-building">
          <BuildingView building={selectedBuilding} focusId={selectedId} highlightId={justPostedId} permissions={permissions} onDelete={handleDelete} onFlag={handleFlag} />
        </Sheet>
      )}

      {mode === 'about' && (
        <Sheet title="About" onClose={closePanel}>
          <About />
        </Sheet>
      )}

      {mode === 'signin' && (
        <Sheet title="Sign in" onClose={closePanel}>
          <SignIn onError={setToast} />
        </Sheet>
      )}

      {mode === 'settings' && (
        <Sheet title="Settings" onClose={closePanel}>
          <Settings user={user} isAdmin={isAdmin} onSignOut={handleSignOut} onError={setToast} samplesOn={samplesOn} onSamples={toggleSamples} />
        </Sheet>
      )}

      {flagTarget && <FlagDialog report={flagTarget} onSend={sendFlag} onClose={() => setFlagTarget(null)} />}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
