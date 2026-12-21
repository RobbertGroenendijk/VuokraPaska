// Groups reports into buildings (same street address) and, inside a building, into apartments.
import { distanceMeters } from './geo.js';

const SAME_SPOT_METERS = 15;

// "Fleminginkatu 12, 00530 Kallio" -> "fleminginkatu 12". Street and number decide the building.
function streetKey(address = '') {
  return address.split(',')[0].trim().toLowerCase().replace(/\s+/g, ' ');
}

// "b23", "B 23" and "b-23" are the same apartment.
const unitKey = (unit = '') => unit.toUpperCase().replace(/[^A-Z0-9ÅÄÖ]/g, '');

const naturalCompare = (a, b) => a.localeCompare(b, 'fi', { numeric: true, sensitivity: 'base' });

export function groupBuildings(reports) {
  const buildings = [];
  for (const r of reports) {
    const key = streetKey(r.address);
    // Same street address, or no address but (almost) the same spot on the map.
    let b = key ? buildings.find((x) => x.key === key) : buildings.find((x) => !x.key && distanceMeters(x.latlng, r.latlng) <= SAME_SPOT_METERS);
    if (!b) {
      b = { key, id: key || `spot-${r.id}`, latlng: r.latlng, address: r.address, reports: [] };
      buildings.push(b);
    }
    b.reports.push(r);
  }
  for (const b of buildings) {
    const byUnit = new Map();
    for (const r of b.reports) {
      const k = unitKey(r.unit);
      if (!byUnit.has(k)) byUnit.set(k, { key: k, unit: r.unit?.trim() || '', reports: [] });
      byUnit.get(k).reports.push(r);
    }
    b.apartments = [...byUnit.values()]
      // Known apartments in order (A 2, A 12, B 3 …); "apartment not given" last.
      .sort((x, y) => (!x.key ? 1 : !y.key ? -1 : naturalCompare(x.unit, y.unit)));
    for (const a of b.apartments) a.reports.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    b.reports.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    b.sample = b.reports.every((r) => r.sample);
  }
  return buildings;
}
