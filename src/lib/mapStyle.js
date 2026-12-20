// Takes OpenFreeMap's minimal "Positron" style and recolours it to match the app, in light and dark.
export const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const PALETTES = {
  light: {
    background: '#f4f4f2',
    residential: '#f1f1ee',
    park: '#e6eee1',
    wood: '#e1eadc',
    water: '#cddce5',
    building: '#e8e8e4',
    buildingLine: '#dcdcd7',
    road: '#ffffff',
    roadSubtle: 'rgba(255,255,255,0.7)',
    casing: '#e1e1dd',
    path: '#ebebe8',
    rail: '#dadad6',
    boundary: '#c4c4c0',
    placeLabel: '#3f3f46',
    roadLabel: '#8a8a93',
    waterLabel: '#6a8599',
    halo: 'rgba(250,250,250,0.9)',
  },
  dark: {
    background: '#131315',
    residential: '#161618',
    park: '#172019',
    wood: '#18221b',
    water: '#0e1a22',
    building: '#1d1d21',
    buildingLine: '#25252a',
    road: '#2b2b30',
    roadSubtle: 'rgba(43,43,48,0.7)',
    casing: '#1a1a1d',
    path: '#212125',
    rail: '#27272c',
    boundary: '#3a3a40',
    placeLabel: '#b4b4bd',
    roadLabel: '#6f6f78',
    waterLabel: '#5d7c92',
    halo: 'rgba(19,19,21,0.9)',
  },
};

export function themeStyle(base, dark) {
  const p = PALETTES[dark ? 'dark' : 'light'];
  const style = structuredClone(base);
  style.layers = style.layers.filter((l) => !/shield|^airport$/.test(l.id));
  for (const l of style.layers) {
    const id = l.id;
    const paint = (l.paint ??= {});
    if (l.type === 'background') paint['background-color'] = p.background;
    else if (l.type === 'raster') l.layout = { ...l.layout, visibility: 'none' };
    else if (id === 'park') paint['fill-color'] = p.park;
    else if (id === 'landcover_wood') paint['fill-color'] = p.wood;
    else if (id === 'landuse_residential') paint['fill-color'] = p.residential;
    else if (id === 'water') paint['fill-color'] = p.water;
    else if (id === 'waterway') paint['line-color'] = p.water;
    else if (id === 'building') {
      paint['fill-color'] = p.building;
      paint['fill-outline-color'] = p.buildingLine;
    } else if (id.startsWith('road_') || id === 'aeroway-area') {
      if (l.type === 'fill') paint['fill-color'] = id === 'aeroway-area' ? p.casing : p.background;
      else paint['line-color'] = p.background;
    } else if (id.startsWith('railway')) paint['line-color'] = id.includes('dashline') ? p.background : p.rail;
    else if (id.startsWith('boundary')) paint['line-color'] = p.boundary;
    else if (l.type === 'line' && /highway|tunnel|aeroway/.test(id)) {
      if (id.includes('casing')) paint['line-color'] = p.casing;
      else if (id.includes('subtle')) paint['line-color'] = p.roadSubtle;
      else if (id.includes('path')) paint['line-color'] = p.path;
      else paint['line-color'] = p.road;
    } else if (l.type === 'symbol') {
      paint['text-color'] = id.startsWith('water') ? p.waterLabel : id.startsWith('highway') ? p.roadLabel : p.placeLabel;
      paint['text-halo-color'] = p.halo;
      paint['text-halo-width'] = 1.4;
    }
  }
  return style;
}

export const placeholderStyle = (dark) => ({
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': PALETTES[dark ? 'dark' : 'light'].background } }],
});
