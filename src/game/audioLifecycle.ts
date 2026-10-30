import { setAudioActivity } from './audio.ts';

interface NativeApp {
  getState(): Promise<{ isActive: boolean }>;
  addListener(name: 'appStateChange', callback: (state: { isActive: boolean }) => void): Promise<{ remove(): Promise<void> }>;
}
let previousCleanup: (() => void) | undefined;

/** One owner for browser + native signals, including late native registration. */
export function bindAudioLifecycle(doc: Document, win: Window, native?: NativeApp) {
  previousCleanup?.();
  let disposed = false;
  let nativeEventSeen = false;
  let removeNative: (() => Promise<void>) | undefined;
  const onVisibility = () => { void setAudioActivity('document', doc.visibilityState === 'visible'); };
  const onHide = () => { void setAudioActivity('page', false); };
  const onShow = () => { void setAudioActivity('page', true); onVisibility(); };
  onShow();
  void setAudioActivity('native', true);
  doc.addEventListener('visibilitychange', onVisibility);
  win.addEventListener('pagehide', onHide);
  win.addEventListener('pageshow', onShow);
  if (native) {
    void native.addListener('appStateChange', ({ isActive }) => {
      if (!disposed) { nativeEventSeen = true; void setAudioActivity('native', isActive); }
    }).then(handle => {
      if (disposed) return handle.remove();
      removeNative = () => handle.remove();
      return native.getState().then(({ isActive }) => { if (!disposed && !nativeEventSeen) void setAudioActivity('native', isActive); });
    }).catch(error => console.warn('[FioForja] Audio lifecycle listener unavailable', error));
  }
  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    doc.removeEventListener('visibilitychange', onVisibility);
    win.removeEventListener('pagehide', onHide);
    win.removeEventListener('pageshow', onShow);
    void removeNative?.().catch(error => console.warn('[FioForja] Audio lifecycle cleanup failed', error));
    void setAudioActivity('page', false);
    if (previousCleanup === cleanup) previousCleanup = undefined;
  };
  previousCleanup = cleanup;
  return cleanup;
}
