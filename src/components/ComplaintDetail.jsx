import { useState } from 'react';
import { categoryById } from '../lib/categories.js';
import { distanceMeters } from '../lib/geo.js';
import { Lightbox, MediaItem } from './Media.jsx';

const NEARBY_METERS = 40;

function formatMonth(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

export default function ComplaintDetail({ complaint: c, all, onSelect, onDelete }) {
  const [photo, setPhoto] = useState(null);
  const cat = categoryById(c.category);
  const nearby = all.filter((o) => o.id !== c.id && distanceMeters(o.latlng, c.latlng) <= NEARBY_METERS);

  return (
    <article className="detail">
      <span className="badge" style={{ '--cat': cat.color }}>
        {cat.emoji} {cat.label}
      </span>
      <h2>{c.title}</h2>
      <p className="meta">
        {[c.address, c.unit].filter(Boolean).join(' · ') || 'Address not given'}
        <br />
        {formatMonth(c.when)}
      </p>

      {(c.viaAgency || c.landlordSurname) && (
        <dl className="facts">
          {c.viaAgency && (
            <div>
              <dt>Agency</dt>
              <dd>{c.agency || 'Yes, name not given'}</dd>
            </div>
          )}
          {c.landlordSurname && (
            <div>
              <dt>Landlord</dt>
              <dd>{c.landlordSurname}</dd>
            </div>
          )}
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
              const oc = categoryById(o.category);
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

      <button
        type="button"
        className="btn btn-danger-ghost"
        onClick={() => confirm('Delete this report? This cannot be undone.') && onDelete(c.id)}
      >
        Delete report
      </button>

      {photo && <Lightbox url={photo} onClose={() => setPhoto(null)} />}
    </article>
  );
}
