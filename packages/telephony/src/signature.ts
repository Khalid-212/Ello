import {
  createPublicKey,
  generateKeyPairSync,
  sign as cryptoSign,
  timingSafeEqual,
  verify as cryptoVerify,
  type KeyObject,
} from "node:crypto";

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const SIGNATURE_SKEW_SECONDS = 300;

export type SignedHeaders = {
  signature: string | null;
  timestamp: string | null;
};

export function ed25519PublicKeyFromBase64(value: string): KeyObject {
  const raw = Buffer.from(value, "base64");
  if (raw.length === 32) {
    return createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, raw]),
      format: "der",
      type: "spki",
    });
  }
  return createPublicKey({ key: raw, format: "der", type: "spki" });
}

export function signedPayload(timestamp: string, body: string) {
  return `${timestamp}|${body}`;
}

export function verifyEd25519Signature(input: {
  publicKeyBase64: string;
  timestamp: string | null;
  signatureBase64: string | null;
  payload: string;
  nowSeconds?: number;
}): boolean {
  if (!input.timestamp || !input.signatureBase64) return false;
  const ts = Number(input.timestamp);
  if (!Number.isFinite(ts)) return false;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > SIGNATURE_SKEW_SECONDS) return false;

  try {
    const key = ed25519PublicKeyFromBase64(input.publicKeyBase64);
    const signature = Buffer.from(input.signatureBase64, "base64");
    if (signature.length !== 64) return false;
    return cryptoVerify(
      null,
      Buffer.from(signedPayload(input.timestamp, input.payload)),
      key,
      signature,
    );
  } catch {
    return false;
  }
}

export function generateEd25519TestKeys() {
  const pair = generateKeyPairSync("ed25519");
  const spki = pair.publicKey.export({ type: "spki", format: "der" });
  const raw = Buffer.isBuffer(spki) ? spki.subarray(-32) : Buffer.from(spki).subarray(-32);
  return {
    publicKeyBase64: raw.toString("base64"),
    privateKey: pair.privateKey,
  };
}

export function signEd25519Payload(
  privateKey: KeyObject,
  timestamp: string,
  payload: string,
) {
  const signature = cryptoSign(
    null,
    Buffer.from(signedPayload(timestamp, payload)),
    privateKey,
  );
  return signature.toString("base64");
}

export function headersMatch(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
