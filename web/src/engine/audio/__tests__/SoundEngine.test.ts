import { describe, expect, it } from 'vitest';
import type { GameManifest } from '../../assets/AssetLoader.ts';
import { SoundEngine, type AudioContextLike } from '../SoundEngine.ts';

function makeMockAudioContext() {
  let currentTime = 0;
  const started: { offset: number; loop: boolean; stopped: boolean }[] = [];
  const masterGain = { gain: { value: 1 }, connect: () => {} } as unknown as GainNode;

  const ctx: AudioContextLike = {
    state: 'running',
    get currentTime() {
      return currentTime;
    },
    destination: {} as AudioNode,
    resume: async () => {},
    decodeAudioData: async () => ({ duration: 1 } as AudioBuffer),
    createGain: () => masterGain,
    createBufferSource: () => {
      const rec = { offset: 0, loop: false, stopped: false };
      started.push(rec);
      return {
        buffer: null,
        set loop(v: boolean) {
          rec.loop = v;
        },
        get loop() {
          return rec.loop;
        },
        onended: null,
        connect: () => {},
        disconnect: () => {},
        start: (_when?: number, offset = 0) => {
          rec.offset = offset;
        },
        stop: () => {
          rec.stopped = true;
        },
      } as unknown as AudioBufferSourceNode;
    },
    close: async () => {},
  };

  return {
    ctx,
    started,
    advanceTime: (dt: number) => {
      currentTime += dt;
    },
  };
}

describe('SoundEngine', () => {
  it('handles puppetSound, soundBusy, and puppetSound(ch, 0) stop', () => {
    const mock = makeMockAudioContext();
    const snd = new SoundEngine(() => mock.ctx);
    snd.registerBuffer(8, 'getPOints', { duration: 1.5 } as AudioBuffer, false);
    snd.registerBuffer(7, 'copterengine', { duration: 2.0 } as AudioBuffer, true);

    expect(snd.soundBusy(3)).toBe(false);
    snd.puppetSound(3, 8);
    expect(snd.soundBusy(3)).toBe(true);

    mock.advanceTime(1.6);
    expect(snd.soundBusy(3)).toBe(false);

    snd.puppetSound(1, 7);
    mock.advanceTime(10);
    expect(snd.soundBusy(1)).toBe(true); // looping remains busy

    snd.puppetSound(1, 0);
    expect(snd.soundBusy(1)).toBe(false);
  });

  it('pauses and resumes from saved offset', () => {
    const mock = makeMockAudioContext();
    const snd = new SoundEngine(() => mock.ctx);
    snd.registerBuffer(7, 'copterengine', { duration: 2.0 } as AudioBuffer, true);

    snd.puppetSound(1, 7);
    mock.advanceTime(1.25);
    snd.pause(1);
    expect(snd.soundBusy(1)).toBe(false);
    expect(mock.started[0].stopped).toBe(true);

    snd.play(1);
    expect(snd.soundBusy(1)).toBe(true);
    expect(mock.started[1].offset).toBeCloseTo(1.25, 5);
  });
});

describe('SoundEngine.loadGameSounds', () => {
  const manifest = {
    members: [
      { castLib: 5, member: 1, type: 6, name: 'Drown', file: 'sounds/5_001__Drown.wav' },
      { castLib: 5, member: 2, type: 6, name: 'copterengine', file: 'sounds/5_002__copter.wav', sound: { loop: true } },
    ],
  } as unknown as GameManifest;

  function stubFetch(available: (url: string) => boolean) {
    const requested: string[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
      requested.push(url);
      const ok = available(url);
      return { ok, status: ok ? 200 : 404, arrayBuffer: async () => new TextEncoder().encode(url).buffer } as Response;
    }) as typeof fetch;
    return { requested, restore: () => (globalThis.fetch = original) };
  }

  function contextDecoding(canDecode: (url: string) => boolean) {
    const mock = makeMockAudioContext();
    mock.ctx.decodeAudioData = async (ab: ArrayBuffer) => {
      const url = new TextDecoder().decode(ab);
      if (!canDecode(url)) throw new DOMException('Unable to decode audio data', 'EncodingError');
      return { duration: 1, url } as unknown as AudioBuffer;
    };
    return mock;
  }

  it('loads the Opus copy of each sound and reports progress', async () => {
    const net = stubFetch(() => true);
    try {
      const snd = new SoundEngine(() => contextDecoding(() => true).ctx);
      const progress: string[] = [];
      await snd.loadGameSounds('rescueblade', manifest, (d, t) => progress.push(`${d}/${t}`));
      expect(net.requested.every((u) => u.endsWith('.opus'))).toBe(true);
      expect(net.requested).toHaveLength(2);
      expect(progress).toEqual(['0/2', '1/2', '2/2']);
      expect(snd.soundBusy(1)).toBe(false);
      snd.puppetSound(1, 2);
      expect(snd.getChannelMember(1)).toBe(2);
    } finally {
      net.restore();
    }
  });

  it('falls back to WAV when the browser cannot decode Opus', async () => {
    const net = stubFetch(() => true);
    try {
      const snd = new SoundEngine(() => contextDecoding((u) => u.endsWith('.wav')).ctx);
      await snd.loadGameSounds('rescueblade', manifest);
      expect(net.requested.filter((u) => u.endsWith('.wav'))).toHaveLength(2);
      snd.puppetSound(1, 1);
      expect(snd.getChannelMember(1)).toBe(1);
    } finally {
      net.restore();
    }
  });

  it('keeps the sounds of a game cached when switching back', async () => {
    const net = stubFetch(() => true);
    try {
      const snd = new SoundEngine(() => contextDecoding(() => true).ctx);
      await snd.loadGameSounds('rescueblade', manifest);
      await snd.loadGameSounds('bermuda', manifest);
      await snd.loadGameSounds('rescueblade', manifest);
      expect(net.requested).toHaveLength(4);
    } finally {
      net.restore();
    }
  });
});
