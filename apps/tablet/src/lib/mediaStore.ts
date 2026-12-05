/** Stores the user's own wallpaper photo/video in IndexedDB (too big for localStorage). */
const DB = 'tabdeck-media';
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function putMedia(key: 'photo' | 'video', blob: Blob) {
  const db = await open();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put(blob, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
export async function getMedia(key: 'photo' | 'video'): Promise<Blob | null> {
  try {
    const db = await open();
    return await new Promise((res) => {
      const r = db.transaction('files').objectStore('files').get(key);
      r.onsuccess = () => res((r.result as Blob) ?? null);
      r.onerror = () => res(null);
    });
  } catch {
    return null;
  }
}
