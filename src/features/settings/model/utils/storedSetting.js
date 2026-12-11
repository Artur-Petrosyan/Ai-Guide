// A reader setting kept in localStorage. In a private window storage may throw: then the default is used and the
// choice just isn't remembered.
export function readSetting(key, allowed, fallback) {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: settings just won't persist */
  }
}
