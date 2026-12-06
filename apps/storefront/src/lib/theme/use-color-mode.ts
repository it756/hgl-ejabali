'use client';

import { useSyncExternalStore } from 'react';

import { COLOR_MODE_STORAGE_KEY, type ColorMode } from './color-mode-script';

const CHANGE_EVENT = 'ejabali:color-mode';
const SYSTEM_QUERY = '(prefers-color-scheme: dark)';

const readStored = (): ColorMode | null => {
  try {
    const stored = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    return stored === 'dark' || stored === 'light' ? stored : null;
  } catch {
    return null;
  }
};

const apply = (mode: ColorMode) => {
  document.documentElement.classList.toggle('dark', mode === 'dark');
};

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(SYSTEM_QUERY);

  // Until the shopper picks a mode, keep following the device setting.
  const onSystemChange = () => {
    if (readStored()) return;
    apply(media.matches ? 'dark' : 'light');
    onChange();
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== COLOR_MODE_STORAGE_KEY) return;
    apply(readStored() ?? (media.matches ? 'dark' : 'light'));
    onChange();
  };

  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  media.addEventListener('change', onSystemChange);

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    media.removeEventListener('change', onSystemChange);
  };
};

const getSnapshot = (): ColorMode =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

const getServerSnapshot = (): ColorMode => 'light';

export const setColorMode = (mode: ColorMode) => {
  try {
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
  } catch {
    // Private browsing: the mode still applies for this page view.
  }
  apply(mode);
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

export function useColorMode() {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return {
    mode,
    setMode: setColorMode,
    toggle: () => setColorMode(mode === 'dark' ? 'light' : 'dark')
  };
}
