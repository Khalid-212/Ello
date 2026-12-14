const MULAW_BIAS = 0x84;
const MULAW_CLIP = 32635;
const MULAW_ENCODE_TABLE = [
  0, 0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
  4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
  5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7,
  7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
  7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
  7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
  7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
  7, 7, 7, 7, 7, 7, 7, 7, 7, 7,
];

export const PHONE_SAMPLE_RATE = 8000;
export const AI_SAMPLE_RATE = 16000;

export function mulawByteToPcm16(ulaw: number): number {
  const inverted = ~ulaw & 0xff;
  const sign = inverted & 0x80;
  const exponent = (inverted >> 4) & 0x07;
  const mantissa = inverted & 0x0f;
  let sample = ((mantissa << 3) + MULAW_BIAS) << exponent;
  sample -= MULAW_BIAS;
  return sign ? -sample : sample;
}

export function pcm16SampleToMulaw(sample: number): number {
  let sign = 0;
  if (sample < 0) {
    sign = 0x80;
    sample = -sample;
  }
  if (sample > MULAW_CLIP) sample = MULAW_CLIP;
  sample += MULAW_BIAS;
  const exponent = MULAW_ENCODE_TABLE[(sample >> 7) & 0xff];
  const mantissa = (sample >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

export function mulawToPcm16(ulaw: Buffer): Buffer {
  const pcm = Buffer.alloc(ulaw.length * 2);
  for (let i = 0; i < ulaw.length; i += 1) {
    pcm.writeInt16LE(mulawByteToPcm16(ulaw[i]), i * 2);
  }
  return pcm;
}

export function pcm16ToMulaw(pcm: Buffer): Buffer {
  const samples = Math.floor(pcm.length / 2);
  const ulaw = Buffer.alloc(samples);
  for (let i = 0; i < samples; i += 1) {
    ulaw[i] = pcm16SampleToMulaw(pcm.readInt16LE(i * 2));
  }
  return ulaw;
}

export function resamplePcm16(
  pcm: Buffer,
  fromRate: number,
  toRate: number,
): Buffer {
  if (fromRate === toRate) return pcm;
  const inSamples = Math.floor(pcm.length / 2);
  if (inSamples === 0) return Buffer.alloc(0);
  const ratio = toRate / fromRate;
  const outSamples = Math.max(1, Math.round(inSamples * ratio));
  const out = Buffer.alloc(outSamples * 2);
  for (let i = 0; i < outSamples; i += 1) {
    const src = i / ratio;
    const left = Math.min(inSamples - 1, Math.floor(src));
    const right = Math.min(inSamples - 1, left + 1);
    const frac = src - left;
    const a = pcm.readInt16LE(left * 2);
    const b = pcm.readInt16LE(right * 2);
    out.writeInt16LE(Math.round(a + (b - a) * frac), i * 2);
  }
  return out;
}

export function phoneMulawToAiPcm16(ulawBase64: string): string {
  const ulaw = Buffer.from(ulawBase64, "base64");
  const pcm8k = mulawToPcm16(ulaw);
  const pcm16k = resamplePcm16(pcm8k, PHONE_SAMPLE_RATE, AI_SAMPLE_RATE);
  return pcm16k.toString("base64");
}

export function aiPcm16ToPhoneMulaw(pcm16Base64: string): string {
  const pcm16k = Buffer.from(pcm16Base64, "base64");
  const pcm8k = resamplePcm16(pcm16k, AI_SAMPLE_RATE, PHONE_SAMPLE_RATE);
  return pcm16ToMulaw(pcm8k).toString("base64");
}
