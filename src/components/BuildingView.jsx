import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ComplaintDetail from './ComplaintDetail.jsx';

// All reports for one building. Swipe sideways between apartments; scroll down through an apartment's reports.
export default function BuildingView({ building, focusId, highlightId, permissions, onDelete, onFlag }) {
  const rowRef = useRef(null);
  const [active, setActive] = useState(0);
  const { apartments } = building;
  const multi = apartments.length > 1;

  const columns = () => [...(rowRef.current?.querySelectorAll('.apt-col') ?? [])];

  function scrollToApartment(i, behavior = 'smooth') {
    const row = rowRef.current;
    const col = columns()[i];
    if (row && col) row.scrollTo({ left: col.offsetLeft - parseFloat(getComputedStyle(row).paddingLeft || 0), behavior });
  }

  // Open on the apartment and report that was picked (e.g. the one just posted).
  useLayoutEffect(() => {
    const i = Math.max(0, apartments.findIndex((a) => a.reports.some((r) => r.id === focusId)));
    setActive(i);
    scrollToApartment(i, 'instant');
    const col = columns()[i];
    const card = col?.querySelector(`[data-report="${CSS.escape(focusId || '')}"]`);
    if (col && card && card !== col.querySelector('.report-card')) col.scrollTop = card.offsetTop - col.offsetTop - 52;
  }, [building.id, focusId]);

  // Keep the apartment tabs in step with sideways swiping.
  useEffect(() => {
    const row = rowRef.current;
    if (!row || !multi) return;
    let frame;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const left = row.scrollLeft;
        const cols = columns();
        let best = 0;
        cols.forEach((c, i) => {
          if (Math.abs(c.offsetLeft - row.offsetLeft - left) < Math.abs(cols[best].offsetLeft - row.offsetLeft - left)) best = i;
        });
        setActive(best);
      });
    };
    row.addEventListener('scroll', onScroll, { passive: true });
    return () => row.removeEventListener('scroll', onScroll);
  }, [building.id, multi]);

  const n = building.reports.length;
  const tabsRef = useRef(null);
  useEffect(() => {
    tabsRef.current?.children[active]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  return (
    <div className="building">
      {building.sample && <p className="sample-note">Example building: made up to show how the site works. Not real complaints.</p>}

      <div className="place">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <div>
          <strong>{building.address || 'Address not given'}</strong>
          <small>
            {n} {n === 1 ? 'report' : 'reports'}
            {multi && ` · ${apartments.length} apartments`}
          </small>
        </div>
      </div>

      {multi && (
        <div className="apt-tabs" role="tablist" ref={tabsRef}>
          {apartments.map((a, i) => (
            <button key={a.key || 'none'} type="button" role="tab" aria-selected={i === active} className={i === active ? 'is-on' : ''} onClick={() => scrollToApartment(i)}>
              {a.unit || 'No apt.'}
              <span>{a.reports.length}</span>
            </button>
          ))}
        </div>
      )}

      <div className={`apt-row${multi ? ' is-multi' : ''}`} ref={rowRef}>
        {apartments.map((a) => (
          <section className="apt-col" key={a.key || 'none'} aria-label={a.unit ? `Apartment ${a.unit}` : 'Apartment not given'}>
            <header className="apt-head">
              <strong>{a.unit ? `Apartment ${a.unit}` : 'Apartment not given'}</strong>
              <span>
                {a.reports.length} {a.reports.length === 1 ? 'report' : 'reports'}
                {a.reports.length > 1 && ' · scroll down'}
              </span>
            </header>
            {a.reports.map((c) => (
              <ComplaintDetail key={c.id} complaint={c} onDelete={onDelete} onFlag={onFlag} focused={c.id === highlightId && n > 1} {...permissions(c)} />
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
