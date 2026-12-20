import { useState } from 'react';
import { categoriesOf, categoryById } from '../lib/categories.js';
import { distanceMeters } from '../lib/geo.js';
import { Lightbox, MediaItem } from './Media.jsx';

const NEARBY_METERS = 40;

function formatMonth(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

// isOwn: the signed-in user wrote it. canDelete: own report, admin, or demo mode. canFlag: someone else's report.
export default function ComplaintDetail({ complaint: c, all, onSelect, onDelete, onFlag, isOwn, canDelete, canFlag }) {
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const nearby = all.filter((o) => o.id !== c.id && distanceMeters(o.latlng, c.latlng) <= NEARBY_METERS);

  return (
    <article className="detail">
      <div className="badges">
        {categoriesOf(c).map((id) => {
          const cat = categoryById(id);
          return (
            <span key={id} className="badge" style={{ '--cat': cat.color }}>
              {cat.emoji} {cat.label}
            </span>
          );
        })}
      </div>
      <h2>{c.title}</h2>
      <p className="meta">
        {[c.address, c.unit].filter(Boolean).join(' · ') || 'Address not given'}
        <br />
        {formatMonth(c.when)}
      </p>

      {c.viaAgency && (
        <dl className="facts">
          <div>
            <dt>Agency</dt>
            <dd>{c.agency || 'Yes, name not given'}</dd>
          </div>
        </dl>
      )}

      <div className="story">
        {c.story.split(/\n{2,}/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      {c.media?.length > 0 && (
        <div className="media-grid">
          {c.media.map((m) => (
            <MediaItem key={m.id} item={m} onOpen={setPhoto} />
          ))}
        </div>
      )}

      {nearby.length > 0 && (
        <section className="nearby">
          <h3>
            {nearby.length} more {nearby.length === 1 ? 'report' : 'reports'} at this address
          </h3>
          <ul>
            {nearby.map((o) => {
              const oc = categoryById(categoriesOf(o)[0]);
              return (
                <li key={o.id}>
                  <button type="button" onClick={() => onSelect(o.id)}>
                    <span>{oc.emoji}</span>
                    <span>
                      <strong>{o.title}</strong>
                      <small>{formatMonth(o.when)}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="posted">Posted {new Date(c.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>

      <div className="detail-actions">
        {canDelete && (
          <button
            type="button"
            className="btn btn-danger-ghost"
            disabled={busy}
            onClick={async () => {
              if (!confirm(isOwn ? 'Delete your report? This cannot be undone.' : 'Delete this report as admin? This cannot be undone.')) return;
              setBusy(true);
              try {
                await onDelete(c);
              } finally {
                setBusy(false);
              }
            }}
          >
            {isOwn ? 'Delete my report' : 'Delete report'}
          </button>
        )}
        {canFlag && (
          <button type="button" className="btn btn-quiet" disabled={flagged} onClick={async () => (await onFlag(c)) && setFlagged(true)}>
            {flagged ? 'Thanks, we will take a look' : 'Report this post'}
          </button>
        )}
      </div>

      {photo && <Lightbox url={photo} onClose={() => setPhoto(null)} />}
    </article>
  );
}
