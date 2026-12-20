import { useEffect, useRef } from 'react';
import { BOUNDS, HELSINKI } from '../lib/geo.js';
import { categoryById } from '../lib/categories.js';

// Leaflet is loaded from a CDN in index.html and available as window.L.
const L = window.L;

function pinIcon(category, { selected = false, draft = false } = {}) {
  const c = draft ? { emoji: '+', color: '#ff4f3a' } : categoryById(category);
  return L.divIcon({
    className: '',
    html: `<div class="pin${selected ? ' is-selected' : ''}${draft ? ' is-draft' : ''}" style="--pin:${c.color}"><span>${c.emoji}</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

// Minimal CARTO basemaps (built on OpenStreetMap): light "Positron" and "Dark Matter", following the system theme.
const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
const tileUrl = () =>
  `https://{s}.basemaps.cartocdn.com/${darkQuery?.matches ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png`;

export default function MapView({ complaints, selectedId, placing, draftLatLng, flyTo, onPick, onDraftMove, onSelect }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const pinsRef = useRef(null);
  const draftRef = useRef(null);
  const live = useRef({});
  live.current = { placing, onPick, onDraftMove, onSelect };

  // Create the map once.
  useEffect(() => {
    if (!L) return;
    const map = L.map(elRef.current, {
      zoomControl: false,
      maxBounds: L.latLngBounds(BOUNDS).pad(0.15),
      maxBoundsViscosity: 0.8,
      minZoom: 11,
    }).setView(HELSINKI, 13);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    const tiles = L.tileLayer(tileUrl(), {
      maxZoom: 20,
      subdomains: 'abcd',
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(map);
    const onTheme = () => tiles.setUrl(tileUrl());
    darkQuery?.addEventListener?.('change', onTheme);
    pinsRef.current = L.layerGroup().addTo(map);
    map.on('click', (e) => {
      if (live.current.placing) live.current.onPick([e.latlng.lat, e.latlng.lng]);
    });
    mapRef.current = map;
    return () => {
      darkQuery?.removeEventListener?.('change', onTheme);
      map.remove();
    };
  }, []);

  // Complaint pins.
  useEffect(() => {
    const layer = pinsRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const c of complaints) {
      const marker = L.marker(c.latlng, {
        icon: pinIcon(c.category, { selected: c.id === selectedId }),
        title: c.title,
        zIndexOffset: c.id === selectedId ? 1000 : 0,
        keyboard: true,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (!live.current.placing) live.current.onSelect(c.id);
      });
      layer.addLayer(marker);
    }
  }, [complaints, selectedId]);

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
      draftRef.current = L.marker(draftLatLng, { icon: pinIcon(null, { draft: true }), draggable: true, zIndexOffset: 2000 }).addTo(map);
      draftRef.current.on('dragend', (e) => {
        const p = e.target.getLatLng();
        live.current.onDraftMove([p.lat, p.lng]);
      });
    } else {
      draftRef.current.setLatLng(draftLatLng);
    }
  }, [draftLatLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!flyTo || !map) return;
    const zoom = flyTo.zoom ?? map.getZoom();
    let target = L.latLng(flyTo.latlng);
    // On phones the bottom sheet covers most of the map, so show the spot near the top of the screen.
    if (window.innerWidth < 860) {
      const size = map.getSize();
      const p = map.project(target, zoom);
      p.y += size.y / 2 - Math.max(110, size.y * 0.13);
      target = map.unproject(p, zoom);
    }
    map.flyTo(target, zoom, { duration: 0.8 });
  }, [flyTo]);

  if (!L) {
    return <div className="map map-error">The map couldn't load. Check your connection and reload the page.</div>;
  }
  return <div ref={elRef} className={`map${placing ? ' is-placing' : ''}`} aria-label="Map of Helsinki" />;
}
