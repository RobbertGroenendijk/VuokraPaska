export const CATEGORIES = [
  { id: 'mould', label: 'Mould & damp', emoji: '🍄', color: '#30a46c' },
  { id: 'pests', label: 'Pests', emoji: '🪳', color: '#a1662f' },
  { id: 'heating', label: 'Cold & heating', emoji: '🥶', color: '#3b82f6' },
  { id: 'water', label: 'Water & leaks', emoji: '🚿', color: '#0ea5b7' },
  { id: 'noise', label: 'Noise', emoji: '🔊', color: '#8b5cf6' },
  { id: 'landlord', label: 'Landlord & deposit', emoji: '💸', color: '#f59e0b' },
  { id: 'repairs', label: 'Repairs & safety', emoji: '🛠️', color: '#e5484d' },
  { id: 'other', label: 'Other', emoji: '💩', color: '#71717a' },
];

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

// A report can have several problem types. Older reports only have `category`.
export const categoriesOf = (report) => (report.categories?.length ? report.categories : [report.category].filter(Boolean));
