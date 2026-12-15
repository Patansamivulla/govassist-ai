import { SupportedLanguage } from "../types";

const LANG_BCP47: Record<SupportedLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  te: "te-IN",
  ta: "ta-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  bn: "bn-IN",
  pa: "pa-IN",
  or: "or-IN",
  as: "as-IN",
  ur: "ur-IN",
  ne: "ne-IN",
  kok: "kok-IN",
  mai: "mai-IN",
  sd: "sd-IN",
  ks: "ks-IN",
  doi: "doi-IN",
  mni: "mni-IN",
  brx: "brx-IN",
  sat: "sat-IN",
  sa: "sa-IN",
};

const LANG_NAME_HINTS: Partial<Record<SupportedLanguage, string[]>> = {
  te: ["telugu", "తెలుగు"],
  hi: ["hindi", "हिन्दी", "हिंदी"],
  ta: ["tamil", "தமிழ்"],
  kn: ["kannada", "ಕನ್ನಡ"],
  ml: ["malayalam", "മലയാളം"],
  mr: ["marathi", "मराठी"],
  gu: ["gujarati", "ગુજરાતી"],
  bn: ["bengali", "bangla", "বাংলা"],
  pa: ["punjabi", "ਪੰਜਾਬੀ"],
  or: ["odia", "oriya", "ଓଡ଼ିଆ"],
  as: ["assamese", "অসমীয়া"],
  ur: ["urdu", "اردو"],
  ne: ["nepali", "नेपाली"],
  sa: ["sanskrit", "संस्कृतम्"],
};

const SCRIPT_FALLBACK_LANG: Partial<Record<SupportedLanguage, string>> = {
  mr: "hi",
  kok: "hi",
  mai: "hi",
  ne: "hi",
  doi: "hi",
  brx: "hi",
  sa: "hi",
  ks: "ur",
  sd: "ur",
};

export function findVoiceForLanguage(voices: SpeechSynthesisVoice[], lang: SupportedLanguage): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const targetBcp = (LANG_BCP47[lang] || "en-IN").toLowerCase();
  const shortCode = lang.toLowerCase();
  const hints = LANG_NAME_HINTS[lang] || [];

  const exact = voices.find((v) => v.lang.toLowerCase() === targetBcp);
  if (exact) return exact;

  const prefix = voices.find(
    (v) => v.lang.toLowerCase() === shortCode || v.lang.toLowerCase().startsWith(`${shortCode}-`)
  );
  if (prefix) return prefix;

  if (hints.length > 0) {
    const byName = voices.find((v) => hints.some((h) => v.name.toLowerCase().includes(h)));
    if (byName) return byName;
  }

  const scriptFallback = SCRIPT_FALLBACK_LANG[lang];
  if (scriptFallback) {
    const fallbackVoice = voices.find((v) => v.lang.toLowerCase().startsWith(scriptFallback));
    if (fallbackVoice) return fallbackVoice;
  }

  if (lang === "en") {
    return voices.find((v) => v.lang.toLowerCase().startsWith("en")) || null;
  }

  return null;
}

function loadAvailableVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const initial = synth.getVoices();
  if (initial.length > 0) return Promise.resolve(initial);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.("voiceschanged", finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.("voiceschanged", finish);
    setTimeout(finish, 350);
  });
}

export function speakText(
  text: string,
  lang: SupportedLanguage,
  onMissingVoice?: (message: string) => void
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();

  void loadAvailableVoices().then((voices) => {
    const utterance = new SpeechSynthesisUtterance(text);
    const targetBcp = LANG_BCP47[lang] || "en-IN";
    const matchedVoice = findVoiceForLanguage(voices, lang);

    utterance.lang = matchedVoice?.lang || targetBcp;
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    } else if (lang !== "en") {
      onMissingVoice?.(
        `No native ${targetBcp} speech voice is installed in this browser/OS. Install the ${targetBcp} speech pack in Windows Settings or open GovAssist AI in Microsoft Edge for natural regional voice output.`
      );
    }
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  });

  return true;
}

export function startVoiceSearch(
  lang: SupportedLanguage,
  onTranscript: (text: string) => void,
  onError?: (err: string) => void
): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (e: { error: string }) => void;
      start: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (e: { error: string }) => void;
      start: () => void;
    };
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    onError?.("Voice recognition is not supported in this browser.");
    return false;
  }
  const rec = new Ctor();
  rec.lang = LANG_BCP47[lang] || "en-IN";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    if (transcript) onTranscript(transcript);
  };
  rec.onerror = (e) => onError?.(e.error);
  rec.start();
  return true;
}
