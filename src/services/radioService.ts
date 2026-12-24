import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import {
  DEFAULT_RADIO_SETTINGS,
  RADIO_LIMITS,
  type RadioSettingsData,
  type RadioTrackRecord,
} from '../types/bosluk';
import { parseAudioUrl, sanitizeStorageFileName } from '../utils/audio';

const RADIO_SETTINGS_DOC = doc(db, 'settings', 'radio');
const RADIO_TRACKS_COL = collection(db, 'settings', 'radio', 'tracks');

function timestampToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return 0;
}

function makeTrackId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `trk_${Date.now().toString(36)}_${rand}`;
}

export function subscribeRadioSettings(
  onUpdate: (settings: RadioSettingsData) => void
): () => void {
  return onSnapshot(
    RADIO_SETTINGS_DOC,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ ...DEFAULT_RADIO_SETTINGS });
        return;
      }
      const d = snap.data();
      onUpdate({
        settingId: 'radio',
        enabled: Boolean(d.enabled),
        activeTrackId: typeof d.activeTrackId === 'string' ? d.activeTrackId : '',
        updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : '',
        updatedByName: typeof d.updatedByName === 'string' ? d.updatedByName : '',
        updatedAtMs: timestampToMs(d.updatedAt),
      });
    },
    (error) => {
      console.error('Radio settings subscription error:', error);
      onUpdate({ ...DEFAULT_RADIO_SETTINGS });
    }
  );
}

export function subscribeRadioTracks(
  onUpdate: (tracks: RadioTrackRecord[]) => void
): () => void {
  const q = query(RADIO_TRACKS_COL, limit(RADIO_LIMITS.MAX_TRACKS));
  return onSnapshot(
    q,
    (snap) => {
      const items: RadioTrackRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        // Skip legacy YouTube-only records cleanly so zero YouTube playback ever occurs
        if (d.sourceType === 'youtube') return;

        const audioUrl =
          typeof d.audioUrl === 'string'
            ? d.audioUrl
            : typeof d.url === 'string'
            ? d.url
            : '';
        if (!parseAudioUrl(audioUrl).ok) return;

        items.push({
          trackId: typeof d.trackId === 'string' ? d.trackId : docSnap.id,
          title: typeof d.title === 'string' ? d.title : 'Lo-Fi Parça',
          audioUrl,
          storagePath: typeof d.storagePath === 'string' ? d.storagePath : '',
          order: typeof d.order === 'number' && Number.isFinite(d.order) ? d.order : 0,
          createdByUid: typeof d.createdByUid === 'string' ? d.createdByUid : '',
          updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : '',
          updatedByName: typeof d.updatedByName === 'string' ? d.updatedByName : '',
          createdAtMs: timestampToMs(d.createdAt),
          updatedAtMs: timestampToMs(d.updatedAt),
        });
      });
      items.sort((a, b) => a.order - b.order || a.createdAtMs - b.createdAtMs);
      onUpdate(items);
    },
    (error) => {
      console.error('Radio tracks subscription error:', error);
      onUpdate([]);
    }
  );
}

export async function saveRadioSettings(params: {
  enabled: boolean;
  activeTrackId: string;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const safeName = (params.actorName.trim() || 'Admin').slice(0, 40);
  try {
    await setDoc(RADIO_SETTINGS_DOC, {
      settingId: 'radio',
      enabled: params.enabled,
      activeTrackId: params.activeTrackId.slice(0, 64),
      updatedByUid: params.actorUid,
      updatedByName: safeName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/radio');
  }
}

export function uploadRadioAudioFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ audioUrl: string; storagePath: string }> {
  const safeName = sanitizeStorageFileName(file.name);
  const uniquePrefix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const storagePath = `radio-tracks/${uniquePrefix}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  const contentType = file.type && file.type.startsWith('audio/')
    ? file.type
    : safeName.endsWith('.ogg')
    ? 'audio/ogg'
    : safeName.endsWith('.m4a')
    ? 'audio/mp4'
    : 'audio/mpeg';

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, { contentType });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress?.(Math.min(100, Math.max(0, pct)));
        }
      },
      (error) => {
        console.error('Firebase Storage upload error:', error);
        reject(error);
      },
      async () => {
        try {
          const audioUrl = await getDownloadURL(task.snapshot.ref);
          onProgress?.(100);
          resolve({ audioUrl, storagePath });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function addRadioTrack(params: {
  title: string;
  audioUrl: string;
  storagePath: string;
  order: number;
  actorUid: string;
  actorName: string;
}): Promise<string> {
  const trackId = makeTrackId();
  const safeTitle = params.title.trim().slice(0, RADIO_LIMITS.TITLE_MAX);
  const safeUrl = params.audioUrl.trim().slice(0, RADIO_LIMITS.URL_MAX);
  const safePath = params.storagePath.trim().slice(0, RADIO_LIMITS.STORAGE_PATH_MAX);
  const safeOrder = Math.max(0, Math.min(10000, Math.floor(params.order)));
  const safeName = (params.actorName.trim() || 'Admin').slice(0, 40);

  try {
    await setDoc(doc(db, 'settings', 'radio', 'tracks', trackId), {
      trackId,
      title: safeTitle,
      audioUrl: safeUrl,
      storagePath: safePath,
      order: safeOrder,
      createdByUid: params.actorUid,
      updatedByUid: params.actorUid,
      updatedByName: safeName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return trackId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `settings/radio/tracks/${trackId}`);
  }
}

export async function reorderRadioTracks(params: {
  orderedTracks: RadioTrackRecord[];
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const safeName = (params.actorName.trim() || 'Admin').slice(0, 40);
  const batch = writeBatch(db);
  params.orderedTracks.forEach((track, idx) => {
    batch.update(doc(db, 'settings', 'radio', 'tracks', track.trackId), {
      order: idx,
      updatedByUid: params.actorUid,
      updatedByName: safeName,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'settings/radio/tracks');
  }
}

export async function deleteRadioTrack(
  trackId: string,
  storagePath?: string
): Promise<void> {
  if (storagePath && storagePath.startsWith('radio-tracks/')) {
    try {
      await deleteObject(ref(storage, storagePath));
    } catch (error) {
      // Ignore missing objects so stale Firestore entries can always be cleaned up
      const code = (error as { code?: string })?.code;
      if (code !== 'storage/object-not-found') {
        console.error('Storage delete warning:', error);
      }
    }
  }
  try {
    await deleteDoc(doc(db, 'settings', 'radio', 'tracks', trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `settings/radio/tracks/${trackId}`);
  }
}
