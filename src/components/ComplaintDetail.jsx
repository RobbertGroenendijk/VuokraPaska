import { useState } from 'react';
import { categoriesOf, categoryById } from '../lib/categories.js';
import { Lightbox, MediaItem } from './Media.jsx';

function formatMonth(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

// "March 2025", "January – March 2025", "December 2025 – February 2026" or "Since May 2025 (still ongoing)".
export function formatPeriod(c) {
  if (c.ongoing) return `Since ${formatMonth(c.when)} (still ongoing)`;
  if (!c.whenEnd || c.whenEnd === c.when) return formatMonth(c.when);
  const sameYear = c.when.slice(0, 4) === c.whenEnd.slice(0, 4);
  const start = sameYear ? new Date(+c.when.slice(0, 4), +c.when.slice(5) - 1, 1).toLocaleDateString('en-GB', { month: 'long' }) : formatMonth(c.when);
  return `${start} – ${formatMonth(c.whenEnd)}`;
}

// Only plain web links are shown (never javascript: or other schemes).
function safeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

// One report, shown as a card inside the building view (the building and apartment are shown above it).
// isOwn: the signed-in user wrote it. canDelete: own report, admin, or demo mode. canFlag: someone else's report.
export default function ComplaintDetail({ complaint: c, onDelete, onFlag, isOwn, canDelete, canFlag, flagged, focused }) {
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);

  return (
    <article className={`detail report-card${focused ? ' is-focused' : ''}`} data-report={c.id}>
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
      <p className="meta">{formatPeriod(c)}</p>

      {(c.viaAgency || c.disputeFiled) && (
        <dl className="facts">
          {c.viaAgency && (
            <div>
              <dt>Agency</dt>
              <dd>{c.agency || 'Yes, name not given'}</dd>
            </div>
          )}
          {c.disputeFiled && (
            <div className="fact-dispute">
              <dt>Consumer Disputes Board</dt>
              <dd>
                Complaint filed
                {safeUrl(c.disputeUrl) && (
                  <a href={safeUrl(c.disputeUrl)} target="_blank" rel="noopener noreferrer nofollow ugc">
                    View case ↗
                  </a>
                )}
              </dd>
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

      <p className="posted">Posted {new Date(c.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>

      {(canDelete || canFlag) && (
        <div className="detail-actions">
          {canDelete && (
            <button
              type="button"
              className="btn btn-danger-ghost"
              disabled={busy}
              onClick={async () => {
                if (!confirm(isOwn ? 'Delete your report? This cannot be undone.' : 'Delete this report? This cannot be undone.')) return;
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
            <button type="button" className="btn btn-quiet btn-flag" disabled={flagged} onClick={() => onFlag(c)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 21V4m0 0h11l-2 4 2 4H5" />
              </svg>
              {flagged ? 'Reported' : 'Report this post'}
            </button>
          )}
        </div>
      )}

      {photo && <Lightbox url={photo} onClose={() => setPhoto(null)} />}
    </article>
  );
}
