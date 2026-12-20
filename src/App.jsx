import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapView from './components/MapView.jsx';
import SearchBox from './components/SearchBox.jsx';
import ComplaintForm from './components/ComplaintForm.jsx';
import ComplaintDetail from './components/ComplaintDetail.jsx';
import { CATEGORIES } from './lib/categories.js';
import { deleteComplaint, listComplaints, saveComplaint } from './lib/db.js';
import { reverseGeocode } from './lib/geo.js';

function Sheet({ title, onClose, children }) {
  return (
    <aside className="sheet" aria-label={title}>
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

function About() {
  return (
    <div className="about">
      <p>
        <strong>VuokraPaska</strong> collects tenants' stories about rental homes in Helsinki: mould, pests, cold flats, leaks,
        noise, lost deposits. Before you sign a lease, check the map for the building.
      </p>
      <h3>How to add a report</h3>
      <ol>
        <li>Tap <strong>Report a problem</strong>.</li>
        <li>Tap the building on the map, or search its address.</li>
        <li>Write what happened and add photos, video or a sound recording.</li>
      </ol>
      <h3>Keep it fair</h3>
      <p>Describe your own experience. Leave out names, phone numbers and faces of other people.</p>
      <div className="notice">
        <strong>Early version.</strong> Reports are saved in this browser only, so other people can't see them yet.
      </div>
    </div>
  );
}

export default function App() {
  const [complaints, setComplaints] = useState([]);
  const [mode, setMode] = useState('browse'); // browse | placing | form | about
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null); // { latlng, address }
  const [filter, setFilter] = useState(null);
  const [flyTo, setFlyTo] = useState(null);
  const [toast, setToast] = useState('');
  const lookupId = useRef(0);

  useEffect(() => {
    listComplaints()
      .then((rows) => setComplaints(rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))))
      .catch(() => setToast("Couldn't open saved reports in this browser."));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const visible = useMemo(() => (filter ? complaints.filter((c) => c.category === filter) : complaints), [complaints, filter]);
  const selected = complaints.find((c) => c.id === selectedId);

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

  function startReport() {
    setSelectedId(null);
    setDraft(null);
    setMode('placing');
  }

  function closePanel() {
    setMode('browse');
    setDraft(null);
    setSelectedId(null);
  }

  async function handleSubmit(complaint) {
    await saveComplaint(complaint);
    setComplaints((all) => [complaint, ...all]);
    setDraft(null);
    setFilter(null);
    setMode('browse');
    setSelectedId(complaint.id);
    setFlyTo({ latlng: complaint.latlng, t: Date.now() });
    setToast('Report posted');
  }

  async function handleDelete(id) {
    await deleteComplaint(id);
    setComplaints((all) => all.filter((c) => c.id !== id));
    setSelectedId(null);
    setToast('Report deleted');
  }

  function handleSearchPick(r) {
    if (mode === 'placing' || mode === 'form') placeDraft(r.latlng, r.label, { zoom: 18 });
    else setFlyTo({ latlng: r.latlng, zoom: 18, t: Date.now() });
  }

  function select(id) {
    const c = complaints.find((x) => x.id === id);
    setMode('browse');
    setSelectedId(id);
    if (c) setFlyTo({ latlng: c.latlng, zoom: 17, t: Date.now() });
  }

  const panelOpen = mode === 'form' || mode === 'about' || (mode === 'browse' && selected);

  return (
    <div className={`app${panelOpen ? ' has-panel' : ''}`}>
      <MapView
        complaints={visible}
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
            <span>
              VuokraPaska
              <small>Helsinki</small>
            </span>
          </button>
          <SearchBox onPick={handleSearchPick} />
        </div>
        {mode === 'browse' && (
          <div className="filters" role="toolbar" aria-label="Filter by problem">
            <button type="button" className={`filter${!filter ? ' is-on' : ''}`} onClick={() => setFilter(null)}>
              All <span className="count">{complaints.length}</span>
            </button>
            {CATEGORIES.map((c) => {
              const n = complaints.filter((x) => x.category === c.id).length;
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

      {mode === 'browse' && !selected && (
        <>
          {complaints.length === 0 && (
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
          <ComplaintForm latlng={draft.latlng} suggestedAddress={draft.address} onSubmit={handleSubmit} onCancel={closePanel} />
        </Sheet>
      )}

      {mode === 'browse' && selected && (
        <Sheet title="Report" onClose={closePanel}>
          <ComplaintDetail key={selected.id} complaint={selected} all={complaints} onSelect={select} onDelete={handleDelete} />
        </Sheet>
      )}

      {mode === 'about' && (
        <Sheet title="About" onClose={closePanel}>
          <About />
        </Sheet>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
