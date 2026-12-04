"use client";

/**
 * Vidéos des reels, gardées sur l'appareil de l'élève (stockage du navigateur) :
 * rien n'est envoyé sur nos serveurs, la vidéo finale est créée dans le navigateur.
 * Sur un autre appareil, il faut réimporter la vidéo.
 */
const DB = "lsd-studio";
const STORE = "clips";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveClip(file: Blob): Promise<string> {
  const id = crypto.randomUUID();
  await tx("readwrite", (s) => s.put(file, id));
  return id;
}

export async function loadClip(id: string): Promise<Blob | null> {
  try {
    return ((await tx("readonly", (s) => s.get(id))) as Blob | undefined) ?? null;
  } catch {
    return null;
  }
}

/** Durée d'une vidéo, lue par le navigateur. */
export function videoLength(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : 0);
    v.onerror = () => reject(new Error("Cette vidéo ne peut pas être lue par ton navigateur."));
    v.src = url;
  });
}
