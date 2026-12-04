import { normalizeSheetRecord, type Campus } from './model';

export interface SyncPayload {
  updatedAt?: string;
  records: Array<Record<string, unknown>>;
}

export function getAppsScriptJsonp(url: string, timeoutMs = 18_000): Promise<SyncPayload> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'script.google.com' || !/^\/macros\/s\/[^/]+\/exec$/.test(parsed.pathname)) {
    return Promise.reject(new Error('Utilise uniquement l’URL de déploiement Apps Script se terminant par /macros/s/…/exec.'));
  }
  return new Promise((resolve, reject) => {
    const callback = `campusSync_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement('script');
    const timer = window.setTimeout(() => finish(new Error('Délai dépassé pendant la synchronisation.')), timeoutMs);
    const cleanup = () => {
      window.clearTimeout(timer);
      script.remove();
      delete (window as unknown as Record<string, unknown>)[callback];
    };
    const finish = (error?: Error, payload?: SyncPayload) => {
      cleanup();
      if (error) reject(error);
      else if (!payload || !Array.isArray(payload.records)) reject(new Error('La source n’a pas renvoyé de liste d’établissements valide.'));
      else resolve(payload);
    };
    (window as unknown as Record<string, unknown>)[callback] = (payload: SyncPayload) => finish(undefined, payload);
    parsed.searchParams.set('callback', callback);
    parsed.searchParams.set('sheet', 'BASE_ETABLISSEMENTS');
    parsed.searchParams.set('_', String(Date.now()));
    script.src = parsed.toString();
    script.async = true;
    script.onerror = () => finish(new Error('Impossible de joindre le déploiement Apps Script.'));
    document.head.appendChild(script);
  });
}

export function recordsFromSync(payload: SyncPayload): Campus[] {
  return payload.records.map((row, index) => normalizeSheetRecord(row, index)).filter((record) => record.name.trim());
}
