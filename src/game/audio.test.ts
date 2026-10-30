import test from 'node:test';
import assert from 'node:assert/strict';

let sequence = 0;
async function harness(deferInitial = false, initialState = 'suspended') {
  const previous = Object.fromEntries(['AudioContext', 'document', 'window'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  let visible = true;
  const timers = new Map<number, () => void>();
  let timerId = 0;
  const contexts: MockContext[] = [];
  const param = () => ({ value: 1, setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime(v: number) { this.value = v; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  class Source {
    frequency = param(); type = ''; buffer = null; started = false; stopped = false;
    connect() {} addEventListener() {} start() { this.started = true; } stop() { this.stopped = true; }
  }
  class MockContext {
    state = initialState; currentTime = 0; sampleRate = 100; destination = {};
    sources: Source[] = []; gains: { gain: ReturnType<typeof param>; connect(): void }[] = [];
    rejectResume = false; defer = deferInitial; pending: (() => void)[] = []; operations = 0; peakOperations = 0;
    constructor() { contexts.push(this); }
    createGain() { const gain = { gain: param(), connect() {} }; this.gains.push(gain); return gain; }
    createOscillator() { const s = new Source(); this.sources.push(s); return s; }
    createBufferSource() { return this.createOscillator(); }
    createBiquadFilter() { return { type: '', frequency: param(), Q: param(), connect() {} }; }
    createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
    async transition(next: string) {
      this.operations++; this.peakOperations = Math.max(this.peakOperations, this.operations);
      try { if (this.defer) await new Promise<void>(r => this.pending.push(r)); if (next === 'running' && this.rejectResume) throw Error('autoplay denied'); this.state = next; }
      finally { this.operations--; }
    }
    resume() { return this.transition('running'); } suspend() { return this.transition('suspended'); }
  }
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: MockContext });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { get visibilityState() { return visible ? 'visible' : 'hidden'; } } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { setTimeout(fn: () => void) { timers.set(++timerId, fn); return timerId; }, clearTimeout(id: number) { timers.delete(id); } } });
  const audio = await import(`./audio.ts?test=${++sequence}`) as typeof import('./audio.ts');
  return { audio, contexts, timers, hide() { visible = false; }, show() { visible = true; }, restore() { for (const [k, descriptor] of Object.entries(previous)) { if (descriptor) Object.defineProperty(globalThis, k, descriptor); else Reflect.deleteProperty(globalThis, k); } } };
}

test('uninitialized/hidden audio never allocates a context or starts effects', async () => {
  const h = await harness(); try { h.hide(); await h.audio.setAudioActivity('document', false); await h.audio.unlockAudio(); h.audio.playPull(); assert.equal(h.contexts.length, 0); assert.equal(h.timers.size, 0); } finally { h.restore(); }
});

test('foreground, active effect cancellation, background guards, mute and valid return', async () => {
  const h = await harness(); try {
    await h.audio.unlockAudio(); const c = h.contexts[0]; assert.equal(c.state, 'running'); assert.equal(h.timers.size, 1);
    h.audio.playPull(); const oldSources = [...c.sources]; assert.ok(oldSources.some(s => s.started));
    await h.audio.setAudioActivity('native', false); assert.equal(c.state, 'suspended'); assert.equal(h.timers.size, 0); assert.ok(oldSources.every(s => s.stopped));
    const count = c.sources.length; h.audio.playCoinJingle(); assert.equal(c.sources.length, count);
    h.audio.setMuted(true); await h.audio.setAudioActivity('native', true); assert.equal(c.state, 'suspended'); assert.equal(h.timers.size, 0);
    h.audio.setMuted(false); await h.audio.unlockAudio(); h.audio.playPull(); assert.equal(c.state, 'running'); assert.ok(c.sources.length > count); assert.equal(h.timers.size, 1);
    for (let i = 0; i < 5; i++) { const a = h.audio.setAudioActivity('native', false); const b = h.audio.setAudioActivity('native', true); await Promise.all([a,b]); }
    assert.equal(h.contexts.length, 1); assert.equal(c.peakOperations, 1); assert.equal(h.timers.size, 1);
    await h.audio.setAudioActivity('page', false); assert.equal(c.state, 'suspended'); assert.equal(h.timers.size, 0);
  } finally { h.restore(); }
});

test('pending initialization/resume is serialized against hide and stale sources', async () => {
  const h = await harness(); try {
    await h.audio.unlockAudio(); const c = h.contexts[0]; await h.audio.setAudioActivity('native', false); c.defer = true;
    const resume = h.audio.setAudioActivity('native', true); const hide = h.audio.setAudioActivity('native', false);
    assert.equal(c.gains[0].gain.value, 0); h.audio.playPull();
    c.defer = false; c.pending.shift()?.(); await Promise.all([resume, hide]);
    assert.equal(c.state, 'suspended'); assert.equal(c.peakOperations, 1); assert.equal(h.timers.size, 0);
  } finally { h.restore(); }
});

test('resume rejection is contained and only a new legitimate gesture retries', async () => {
  const h = await harness(); try {
    await h.audio.unlockAudio(); const c = h.contexts[0]; await h.audio.setAudioActivity('native', false); c.rejectResume = true;
    await h.audio.setAudioActivity('native', true); assert.equal(c.state, 'suspended'); assert.equal(h.timers.size, 0);
    c.rejectResume = false; await h.audio.unlockAudio(); assert.equal(c.state, 'running'); assert.equal(h.timers.size, 1);
  } finally { h.restore(); }
});

test('background during first asynchronous unlock wins over its late completion', async () => {
  const h = await harness(true); try {
    const initializing = h.audio.unlockAudio(); const c = h.contexts[0];
    h.hide(); const hidden = h.audio.setAudioActivity('document', false);
    c.defer = false; c.pending.shift()?.(); await Promise.all([initializing, hidden]);
    assert.equal(c.state, 'suspended'); assert.equal(h.timers.size, 0); assert.equal(c.gains[0].gain.value, 0);
    h.show(); await h.audio.setAudioActivity('native', false); await h.audio.setAudioActivity('document', true);
    assert.equal(c.state, 'suspended');
    await h.audio.setAudioActivity('native', true); assert.equal(c.state, 'running');
  } finally { h.restore(); }
});

test('an initially running browser context still suspends on same-turn hide', async () => {
  const h = await harness(false, 'running'); try {
    const unlocking = h.audio.unlockAudio(); const hiding = h.audio.setAudioActivity('native', false);
    await Promise.all([unlocking, hiding]); assert.equal(h.contexts[0].state, 'suspended'); assert.equal(h.timers.size, 0);
  } finally { h.restore(); }
});

test('all existing effects remain callable and none can create sources in background', async () => {
  const h = await harness(); try {
    await h.audio.unlockAudio(); const c = h.contexts[0];
    const effects = [() => h.audio.playClang(.6,'perfect'), h.audio.playUpgradeChime, h.audio.playWhoosh, h.audio.playHiss, h.audio.playPull, h.audio.playCrack, h.audio.playShatter, h.audio.playRuneHum, h.audio.playCoinJingle, () => h.audio.playLootFanfare('Relíquia'), h.audio.playFusionHum, h.audio.playFusionSuccess];
    for (const play of effects) { const n = c.sources.length; play(); assert.ok(c.sources.length > n); }
    await h.audio.setAudioActivity('native', false); const n = c.sources.length;
    for (const play of effects) play(); assert.equal(c.sources.length, n);
  } finally { h.restore(); }
});
