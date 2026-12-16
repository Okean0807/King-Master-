import type { MusicThemeId, SfxId } from './audioConfig';

export interface AudioManifest {
  readonly music?: Partial<Record<MusicThemeId, string>>;
  readonly ambience?: Record<string, string>;
  readonly sfx?: Partial<Record<SfxId, string>>;
}

export class AudioAssetLoader {
  private manifestPromise: Promise<AudioManifest | null> | null = null;
  private manifest: AudioManifest | null = null;
  private readonly bufferCache = new Map<string, AudioBuffer | null>();
  private readonly pendingLoads = new Map<string, Promise<AudioBuffer | null>>();

  public async loadManifest(): Promise<AudioManifest | null> {
    if (this.manifest !== null) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;
    if (typeof fetch !== 'function') return null;

    this.manifestPromise = fetch('/audio/manifest.json', { cache: 'no-cache' })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as AudioManifest;
        this.manifest = data;
        return data;
      })
      .catch(() => null);
    return this.manifestPromise;
  }

  public getBufferUrlForMusic(theme: MusicThemeId): string | null {
    return this.manifest?.music?.[theme] ?? null;
  }

  public getBufferUrlForSfx(id: SfxId): string | null {
    return this.manifest?.sfx?.[id] ?? null;
  }

  public async getOrFetchBuffer(
    ctx: AudioContext,
    url: string,
  ): Promise<AudioBuffer | null> {
    if (this.bufferCache.has(url)) return this.bufferCache.get(url) ?? null;
    const inflight = this.pendingLoads.get(url);
    if (inflight) return inflight;

    const task = fetch(url)
      .then(async (res) => {
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        return await ctx.decodeAudioData(arr);
      })
      .then((buf) => {
        this.bufferCache.set(url, buf);
        this.pendingLoads.delete(url);
        return buf;
      })
      .catch(() => {
        this.bufferCache.set(url, null);
        this.pendingLoads.delete(url);
        return null;
      });
    this.pendingLoads.set(url, task);
    return task;
  }
}
