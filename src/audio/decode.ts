export const TARGET_SR = 16000;
export const MAX_ANALYSIS_SEC = 10;

export class DecodeError extends Error {
  readonly code = 'decode' as const;
  constructor(message = 'File audio tidak bisa dibaca.') {
    super(message);
    this.name = 'DecodeError';
  }
}

export interface DecodedAudio {
  /** PCM mono 16 kHz, hanya 10 detik pertama (maks. 160.000 sampel). */
  pcm: Float32Array;
  /** Durasi asli audio sebelum dipotong. */
  durationSec: number;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Decode blob audio apa pun yang didukung browser → mono 16 kHz (maks. 10 detik pertama).
 * Melempar DecodeError bila gagal.
 */
export async function decodeToMono16k(blob: Blob): Promise<DecodedAudio> {
  const AudioCtx = getAudioContextCtor();
  if (!AudioCtx || typeof OfflineAudioContext === 'undefined') {
    throw new DecodeError('Browser tidak mendukung pemrosesan audio.');
  }

  const arrayBuffer = await blob.arrayBuffer();
  const decodeCtx = new AudioCtx();
  let buffer: AudioBuffer;
  try {
    buffer = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    throw new DecodeError();
  } finally {
    void decodeCtx.close().catch(() => undefined);
  }

  const durationSec = buffer.duration;
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    throw new DecodeError();
  }

  // Downmix ke mono, potong ke 10 detik pertama (pada sample rate asli)
  const sourceFrames = Math.min(buffer.length, Math.ceil(MAX_ANALYSIS_SEC * buffer.sampleRate));
  const mono = new AudioBuffer({
    numberOfChannels: 1,
    length: Math.max(1, sourceFrames),
    sampleRate: buffer.sampleRate,
  });
  const monoData = mono.getChannelData(0);
  const channels = buffer.numberOfChannels;
  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < sourceFrames; i++) {
      monoData[i] = (monoData[i] as number) + (data[i] as number) / channels;
    }
  }

  // Resample ke 16 kHz mono via OfflineAudioContext
  const analysisSec = Math.min(durationSec, MAX_ANALYSIS_SEC);
  const targetLength = Math.max(1, Math.ceil(analysisSec * TARGET_SR));
  const offline = new OfflineAudioContext(1, targetLength, TARGET_SR);
  const source = offline.createBufferSource();
  source.buffer = mono;
  source.connect(offline.destination);
  source.start(0);

  let rendered: AudioBuffer;
  try {
    rendered = await offline.startRendering();
  } catch {
    throw new DecodeError();
  }

  const maxSamples = MAX_ANALYSIS_SEC * TARGET_SR;
  const raw = rendered.getChannelData(0);
  const pcm = raw.length > maxSamples ? raw.slice(0, maxSamples) : raw.slice();
  return { pcm: new Float32Array(pcm), durationSec };
}
