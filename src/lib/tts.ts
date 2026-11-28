import { Modality } from "@google/genai";
import { gemini } from "@/lib/gemini";
import type { CallLanguage } from "@/lib/receptionist-prompt";

/** Best Amharic fidelity. */
export const TTS_MODEL_PREMIUM = "gemini-3.8-flash-tts";
/** Faster English agent replies. */
export const TTS_MODEL_FAST = "gemini-3.8-flash-lite-tts";

function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = pcm.length;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  pcm.copy(buffer, 44);

  return buffer;
}

export async function synthesizeSpeech(params: {
  text: string;
  language: CallLanguage;
}) {
  // Gemini TTS models recite `text` verbatim — never put style instructions here.
  const spokenText = params.text.trim();
  if (!spokenText) {
    throw new Error("TTS requires non-empty text");
  }

  const model =
    params.language === "am" ? TTS_MODEL_PREMIUM : TTS_MODEL_FAST;
  const voiceName = params.language === "am" ? "Kore" : "Aoede";

  const response = await gemini.models.generateContent({
    model,
    contents: spokenText,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const inline = response.candidates?.[0]?.content?.parts?.find(
    (part) => part.inlineData?.data,
  )?.inlineData;

  if (!inline?.data) {
    throw new Error("TTS returned no audio");
  }

  const mimeType = inline.mimeType ?? "audio/L16;rate=24000";
  const raw = Buffer.from(inline.data, "base64");

  if (mimeType.includes("L16") || mimeType.includes("pcm")) {
    const rateMatch = mimeType.match(/rate=(\d+)/);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const wav = pcmToWav(raw, sampleRate);
    return {
      mimeType: "audio/wav",
      base64: wav.toString("base64"),
      model,
    };
  }

  return {
    mimeType,
    base64: inline.data,
    model,
  };
}
