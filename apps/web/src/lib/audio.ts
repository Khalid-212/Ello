const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

export function floatTo16BitPCM(float32: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);

  for (let i = 0; i < float32.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }

  return buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;

  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }

  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes.buffer;
}

export function downsampleTo16kHz(
  input: Float32Array,
  inputSampleRate: number,
): Float32Array {
  if (inputSampleRate === INPUT_SAMPLE_RATE) return input;

  const ratio = inputSampleRate / INPUT_SAMPLE_RATE;
  const length = Math.floor(input.length / ratio);
  const result = new Float32Array(length);

  for (let i = 0; i < length; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.floor((i + 1) * ratio);
    let sum = 0;
    let count = 0;

    for (let j = start; j < end && j < input.length; j += 1) {
      sum += input[j];
      count += 1;
    }

    result[i] = count > 0 ? sum / count : 0;
  }

  return result;
}

export class PcmPlayer {
  private context: AudioContext | null = null;
  private nextTime = 0;
  private sources = new Set<AudioBufferSourceNode>();

  async resume() {
    if (!this.context) {
      this.context = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE });
    }

    if (this.context.state === "suspended") {
      await this.context.resume();
    }
  }

  enqueueBase64Pcm(base64: string) {
    if (!this.context) return;

    const pcm = base64ToArrayBuffer(base64);
    const samples = new Int16Array(pcm);
    const float32 = new Float32Array(samples.length);

    for (let i = 0; i < samples.length; i += 1) {
      float32[i] = samples[i] / 0x8000;
    }

    const buffer = this.context.createBuffer(
      1,
      float32.length,
      OUTPUT_SAMPLE_RATE,
    );
    buffer.copyToChannel(float32, 0);

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);

    const startAt = Math.max(this.context.currentTime, this.nextTime);
    source.start(startAt);
    this.nextTime = startAt + buffer.duration;
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }

  interrupt() {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }

    this.sources.clear();
    this.nextTime = this.context?.currentTime ?? 0;
  }

  async close() {
    this.interrupt();
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
  }
}

export type MicStreamer = {
  stop: () => void;
};

export async function startMicStreamer(
  onPcmBase64: (base64: string) => void,
): Promise<MicStreamer> {
  const mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const context = new AudioContext();
  const source = context.createMediaStreamSource(mediaStream);
  // ~20–40ms chunks keep Live turn-taking snappy (Google Live best practice).
  const processor = context.createScriptProcessor(1024, 1, 1);

  processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0);
    const downsampled = downsampleTo16kHz(input, context.sampleRate);
    const pcm = floatTo16BitPCM(downsampled);
    onPcmBase64(arrayBufferToBase64(pcm));
  };

  const silent = context.createGain();
  silent.gain.value = 0;

  source.connect(processor);
  processor.connect(silent);
  silent.connect(context.destination);

  return {
    stop: () => {
      processor.disconnect();
      source.disconnect();
      silent.disconnect();
      mediaStream.getTracks().forEach((track) => track.stop());
      void context.close();
    },
  };
}
