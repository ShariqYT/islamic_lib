"use client";

import type { PlayerTrack } from "@/lib/player/types";
import { offlineSaveError } from "@/lib/player/offline-policy";

// Keep the IndexedDB name stable across the brand rename so saved offline recordings remain available.
const databaseName = "nasheed-library-offline";
const databaseVersion = 1;
const audioStoreName = "audio";
const metadataStoreName = "metadata";

export interface OfflineTrackMetadata {
  track: PlayerTrack;
  savedAt: string;
  sizeBytes: number;
  contentType: string;
}

interface OfflineTrackRecord extends OfflineTrackMetadata {
  audio: Blob;
}

function openDatabase() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("Offline storage is not supported in this browser."));
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(audioStoreName)) database.createObjectStore(audioStoreName, { keyPath: "track.id" });
      if (!database.objectStoreNames.contains(metadataStoreName)) database.createObjectStore(metadataStoreName, { keyPath: "track.id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Offline storage could not be opened."));
    request.onblocked = () => reject(new Error("Offline storage is busy in another tab. Close the other tab and retry."));
  });
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Offline storage request failed."));
  });
}

export async function listOfflineTracks(): Promise<OfflineTrackMetadata[]> {
  const database = await openDatabase();
  try {
    return await requestResult(database.transaction(metadataStoreName, "readonly").objectStore(metadataStoreName).getAll()) as OfflineTrackMetadata[];
  } finally {
    database.close();
  }
}

export async function getOfflineTrack(trackId: string): Promise<OfflineTrackRecord | null> {
  const database = await openDatabase();
  try {
    return await requestResult(database.transaction(audioStoreName, "readonly").objectStore(audioStoreName).get(trackId)) as OfflineTrackRecord | undefined ?? null;
  } finally {
    database.close();
  }
}

export async function saveOfflineTrack(track: PlayerTrack, audio: Blob) {
  const database = await openDatabase();
  try {
    const transaction = database.transaction([audioStoreName, metadataStoreName], "readwrite");
    const audioStore = transaction.objectStore(audioStoreName);
    const metadataStore = transaction.objectStore(metadataStoreName);
    const existing = await requestResult(audioStore.get(track.id)) as OfflineTrackRecord | undefined;
    const allMetadata = await requestResult(metadataStore.getAll()) as OfflineTrackMetadata[];
    const currentBytes = allMetadata.reduce((total, item) => total + item.sizeBytes, 0) - (existing?.sizeBytes ?? 0);
    const error = offlineSaveError(audio.size, currentBytes);
    if (error) {
      transaction.abort();
      throw new Error(error);
    }
    const metadata: OfflineTrackMetadata = {
      track,
      savedAt: new Date().toISOString(),
      sizeBytes: audio.size,
      contentType: audio.type || "application/octet-stream",
    };
    audioStore.put({ ...metadata, audio } satisfies OfflineTrackRecord);
    metadataStore.put(metadata);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Offline recording could not be saved."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Offline recording could not be saved."));
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      throw new Error("This device is out of storage. Remove a saved recording and try again.");
    }
    throw error;
  } finally {
    database.close();
  }
}

export async function removeOfflineTrack(trackId: string) {
  const database = await openDatabase();
  try {
    const transaction = database.transaction([audioStoreName, metadataStoreName], "readwrite");
    transaction.objectStore(audioStoreName).delete(trackId);
    transaction.objectStore(metadataStoreName).delete(trackId);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Offline recording could not be removed."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Offline recording could not be removed."));
    });
  } finally {
    database.close();
  }
}
