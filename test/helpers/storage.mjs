// In-memory localStorage/sessionStorage for the tests that need them, plus a
// window alias (src/remote/device-id.js looks for window.BigwordsAndroid).
// Import for side effects; vitest's jsdom used to provide the real thing.
const makeStorage = () => {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(i) {
      return [...map.keys()][i] ?? null;
    },
    getItem(k) {
      return map.has(String(k)) ? map.get(String(k)) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(String(k));
    },
    clear() {
      map.clear();
    },
  };
};

if (!globalThis.localStorage) globalThis.localStorage = makeStorage();
if (!globalThis.sessionStorage) globalThis.sessionStorage = makeStorage();
if (!globalThis.window) globalThis.window = globalThis;
