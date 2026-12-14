"use client";

import { useState } from "react";
import type { CallLanguage } from "@ello/core";
import { RetellCall } from "@/components/retell-call";
import { VoiceCall } from "@/components/voice-call";

/** English runs on Retell; Amharic stays on the Ello gateway (Retell has no Amharic). */
export function CallLine({ businessName }: { businessName: string }) {
  const [language, setLanguage] = useState<CallLanguage>("en");
  return language === "en" ? (
    <RetellCall businessName={businessName} onLanguageChange={setLanguage} />
  ) : (
    <VoiceCall
      businessName={businessName}
      initialLanguage="am"
      onLanguageChange={setLanguage}
    />
  );
}
