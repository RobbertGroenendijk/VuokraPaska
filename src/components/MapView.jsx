import { useEffect, useRef, useState } from 'react';
import { BOUNDS, HELSINKI } from '../lib/geo.js';
import { categoriesOf, categoryById } from '../lib/categories.js';
import { BASE_STYLE_URL, placeholderStyle, themeStyle } from '../lib/mapStyle.js';
import { isDark, onThemeChange } from '../lib/theme.js';

// MapLibre GL is loaded from a CDN in index.html and available as window.maplibregl.
// Our coordinates are [lat, lng]; MapLibre wants [lng, lat].
const ml = window.maplibregl;
const toLngLat = ([lat, lng]) => [lng, lat];

// MapLibre moves a marker by setting a CSS transform on its element. So the element we hand to MapLibre is a
// plain wrapper, and all our styling and animation (hover, selected, ripple) lives on the .pin inside it.
// Animating the wrapper's transform would make pins drift behind the map while it moves.
function pinElement(category, { selected = false, draft = false, extra = 0, count = 1, sample = false } = {}) {
  const c = draft ? { emoji: '+', color: '#ff4f3a' } : categoryById(category);
  const wrap = document.createElement('div');
  wrap.className = 'pin-wrap';
  const pin = document.createElement('div');
  pin.className = `pin${selected ? ' is-selected' : ''}${draft ? ' is-draft' : ''}${count > 1 ? ' is-stack' : ''}${sample ? ' is-sample' : ''}`;
  pin.style.setProperty('--pin', c.color);
  pin.innerHTML = `<span>${c.emoji}</span>${count > 1 ? `<b class="pin-count">${count}</b>` : extra ? `<b class="pin-extra">+${extra}</b>` : ''}`;
  wrap.appendChild(pin);
  return wrap;
}

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function MapView({ buildings, selectedId, placing, draftLatLng, flyTo, onPick, onDraftMove, onSelect }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const draftRef = useRef(null);
  const live = useRef({});
  live.current = { placing, onPick, onDraftMove, onSelect };
  const [failed] = useState(() => !ml || !supportsWebGL());

  // Create the map once.
  useEffect(() => {
    if (failed) return;
    const [[s, w], [n, e]] = BOUNDS;
    const pad = 0.12;
    const map = new ml.Map({
      container: elRef.current,
      style: placeholderStyle(isDark()),
      center: toLngLat(HELSINKI),
      zoom: 12.5,
      minZoom: 10.5,
      maxZoom: 19,
      maxBounds: [
        [w - pad, s - pad / 2],
        [e + pad, n + pad / 2],
      ],
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new ml.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(
      new ml.AttributionControl({
        compact: true,
        customAttribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
      }),
      'bottom-left',
    );

    let base;
    const applyTheme = () => base && map.setStyle(themeStyle(base, isDark()));
    fetch(BASE_STYLE_URL)
      .then((r) => r.json())
      .then((json) => {
        if (!Array.isArray(json?.layers)) return;
        base = json;
        applyTheme();
      })
      .catch(() => {});
    const stopWatching = onThemeChange(applyTheme);

    map.on('click', (ev) => {
      if (ev.originalEvent?.target?.closest?.('.pin')) return;
      if (live.current.placing) live.current.onPick([ev.lngLat.lat, ev.lngLat.lng]);
    });
    mapRef.current = map;
    return () => {
      stopWatching();
      map.remove();
    };
  }, [failed]);

  // One pin per building. The colour and icon come from the newest report; a number shows when there are several.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = buildings.map((b) => {
      const newest = b.reports[0];
      const cats = categoriesOf(newest);
      const isSelected = b.reports.some((r) => r.id === selectedId);
      const count = b.reports.length;
      const el = pinElement(cats[0], { selected: isSelected, extra: count > 1 ? 0 : cats.length - 1, count, sample: b.sample });
      el.title = count > 1 ? `${b.address} · ${count} reports` : newest.title;
      if (isSelected) el.style.zIndex = 2;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!live.current.placing) live.current.onSelect(b.apartments[0].reports[0].id);
      });
      return new ml.Marker({ element: el }).setLngLat(toLngLat(b.latlng)).addTo(map);
    });
  }, [buildings, selectedId]);

  // The pin being placed for a new report. It can be dragged to fine-tune the spot.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!draftLatLng) {
      draftRef.current?.remove();
      draftRef.current = null;
      return;
    }
    if (!draftRef.current) {
      const el = pinElement(null, { draft: true });
      el.style.zIndex = 3;
      draftRef.current = new ml.Marker({ element: el, draggable: true }).setLngLat(toLngLat(draftLatLng)).addTo(map);
      draftRef.current.on('dragend', (ev) => {
        const p = ev.target.getLngLat();
        live.current.onDraftMove([p.lat, p.lng]);
      });
    } else {
      draftRef.current.setLngLat(toLngLat(draftLatLng));
    }
  }, [draftLatLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!flyTo || !map) return;
    // On phones the bottom sheet covers most of the map, so show the spot near the top of the screen.
    const h = map.getContainer().clientHeight;
    const offsetY = window.innerWidth < 860 ? -(h / 2 - Math.max(110, h * 0.13)) : 0;
    map.flyTo({ center: toLngLat(flyTo.latlng), zoom: flyTo.zoom ?? map.getZoom(), offset: [0, offsetY], duration: 900, essential: true });
  }, [flyTo]);

  if (failed) {
    return <div className="map map-error">The map couldn't load. Check your connection, or try another browser.</div>;
  }
  return <div ref={elRef} className={`map${placing ? ' is-placing' : ''}`} aria-label="Map of Helsinki" />;
}
