export const CATEGORIES = [
  { id: 'mould', label: 'Mould & damp', emoji: '🍄', color: '#3f9b4f' },
  { id: 'pests', label: 'Pests', emoji: '🪳', color: '#9a5b34' },
  { id: 'heating', label: 'Cold & heating', emoji: '🥶', color: '#2f7fd6' },
  { id: 'water', label: 'Water & leaks', emoji: '🚿', color: '#118a9c' },
  { id: 'noise', label: 'Noise', emoji: '🔊', color: '#7a52e0' },
  { id: 'landlord', label: 'Landlord & deposit', emoji: '💸', color: '#e7731c' },
  { id: 'repairs', label: 'Repairs & safety', emoji: '🛠️', color: '#d9363e' },
  { id: 'other', label: 'Other', emoji: '💩', color: '#6b625a' },
];

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
