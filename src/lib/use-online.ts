import { useSyncExternalStore } from 'react';

function subscribe(listener: () => void): () => void {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

function snapshot(): boolean {
  return window.navigator.onLine;
}

function serverSnapshot(): boolean {
  return true;
}

/** Whether the browser has a connection (`navigator.onLine` + `online`/`offline`). */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
