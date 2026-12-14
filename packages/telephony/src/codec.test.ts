import { describe, expect, it } from "vitest";
import {
  mulawToPcm16,
  pcm16ToMulaw,
  phoneMulawToAiPcm16,
  resamplePcm16,
} from "./codec";

describe("G.711 μ-law codec", () => {
  it("round-trips silence and a tone without exploding", () => {
    const pcm = Buffer.alloc(160 * 2);
    for (let i = 0; i < 160; i += 1) {
      pcm.writeInt16LE(Math.round(8000 * Math.sin((i / 160) * Math.PI * 2)), i * 2);
    }
    const ulaw = pcm16ToMulaw(pcm);
    expect(ulaw.length).toBe(160);
    const back = mulawToPcm16(ulaw);
    expect(back.length).toBe(pcm.length);
    const original = pcm.readInt16LE(40);
    const recovered = back.readInt16LE(40);
    expect(Math.abs(original - recovered)).toBeLessThan(2500);
  });

  it("upsamples 8 kHz PCM to 16 kHz", () => {
    const pcm8k = Buffer.alloc(80 * 2);
    const pcm16k = resamplePcm16(pcm8k, 8000, 16000);
    expect(pcm16k.length).toBe(160 * 2);
  });

  it("converts phone μ-law frames to 16 kHz PCM for the AI path", () => {
    const ulaw = Buffer.alloc(160, 0xff);
    const pcm = Buffer.from(phoneMulawToAiPcm16(ulaw.toString("base64")), "base64");
    expect(pcm.length).toBe(320 * 2);
  });
});
