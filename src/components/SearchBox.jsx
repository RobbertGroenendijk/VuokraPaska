import { useEffect, useRef, useState } from 'react';
import { searchAddress } from '../lib/geo.js';

export default function SearchBox({ onPick }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 3) {
      setResults([]);
      setStatus('');
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setStatus('Searching…');
      try {
        const rows = await searchAddress(query, ctrl.signal);
        setResults(rows);
        setStatus(rows.length ? '' : 'No addresses found in Helsinki');
      } catch (e) {
        if (e.name !== 'AbortError') setStatus(e.message);
      }
    }, 600);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  function pick(r) {
    onPick(r);
    setQ(r.label);
    setOpen(false);
  }

  return (
    <div className="search" ref={boxRef}>
      <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        placeholder="Search an address, e.g. Mannerheimintie 5"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Enter' && results[0] && pick(results[0])}
        aria-label="Search an address in Helsinki"
      />
      {open && (results.length > 0 || status) && (
        <ul className="search-results" role="listbox">
          {status && <li className="search-status">{status}</li>}
          {results.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => pick(r)}>
                <strong>{r.label}</strong>
                <span>{r.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
