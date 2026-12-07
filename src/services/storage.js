const KEYS = {
  PROFILE: 'bumb_profile_v1',
  HISTORY: 'bumb_history_v1',
  FAVORITES: 'bumb_favorites_v1',
};

export const DEFAULT_PROFILE = {
  firstName: 'Camille',
  trimester: 2,
  toxoImmune: false,
  gestationalDiabetes: false,
  allergies: [],
};

export function loadProfile() {
  try {
    const raw = localStorage.getItem(KEYS.PROFILE);
    return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : { ...DEFAULT_PROFILE };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  try {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore quota errors
  }
}

export function loadFavorites() {
  try {
    const raw = localStorage.getItem(KEYS.FAVORITES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(barcodes) {
  try {
    localStorage.setItem(KEYS.FAVORITES, JSON.stringify(barcodes));
  } catch {
    // ignore quota errors
  }
}
