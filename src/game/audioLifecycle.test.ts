import test from 'node:test';
import assert from 'node:assert/strict';
import { bindAudioLifecycle } from './audioLifecycle.ts';

class Target extends EventTarget {
  visibilityState = 'visible';
  listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  override addEventListener(name: string, callback: EventListenerOrEventListenerObject | null) {
    if (callback) { const set = this.listeners.get(name) ?? new Set(); set.add(callback); this.listeners.set(name, set); }
    super.addEventListener(name, callback);
  }
  override removeEventListener(name: string, callback: EventListenerOrEventListenerObject | null) {
    if (callback) this.listeners.get(name)?.delete(callback);
    super.removeEventListener(name, callback);
  }
  count() { return [...this.listeners.values()].reduce((n, set) => n + set.size, 0); }
}

test('one binding owns visibility/page events and cleanup is idempotent', () => {
  const doc = new Target(), win = new Target();
  const a = bindAudioLifecycle(doc as unknown as Document, win as unknown as Window);
  const b = bindAudioLifecycle(doc as unknown as Document, win as unknown as Window);
  a(); assert.equal(doc.count(), 1); assert.equal(win.count(), 2);
  doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('pagehide')); win.dispatchEvent(new Event('pageshow'));
  b(); b(); assert.equal(doc.count() + win.count(), 0);
});

test('late native registration is removed after unmount rather than leaked', async () => {
  let resolve!: (value: { remove(): Promise<void> }) => void;
  let removed = 0, states = 0;
  const native = { addListener: () => new Promise<{ remove(): Promise<void> }>(r => { resolve = r; }), getState: async () => { states++; return { isActive: true }; } };
  const cleanup = bindAudioLifecycle(new Target() as unknown as Document, new Target() as unknown as Window, native);
  cleanup(); resolve({ remove: async () => { removed++; } });
  await new Promise(r => setImmediate(r));
  assert.equal(removed, 1); assert.equal(states, 0);
});
