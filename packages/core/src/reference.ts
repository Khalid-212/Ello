import { randomInt } from "node:crypto";

/** No 0/O/1/I/L — those are ambiguous when read aloud. */
export const SPEAKABLE_CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const REFERENCE_LENGTH = 5;

export function makeSpeakableReference(length = REFERENCE_LENGTH) {
  let token = "";
  for (let i = 0; i < length; i += 1) {
    token += SPEAKABLE_CHARSET[randomInt(SPEAKABLE_CHARSET.length)];
  }
  return token;
}

export function isSpeakableReference(value: string) {
  return new RegExp(`^[${SPEAKABLE_CHARSET}]{${REFERENCE_LENGTH}}$`).test(value);
}

export function speakableReferenceHint(reference: string) {
  return reference.split("").join(" ");
}
