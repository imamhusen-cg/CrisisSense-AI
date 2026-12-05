import { useRef, useState } from "react";

interface BrowserSpeechEvent {
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: BrowserSpeechEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

/**
 * Hook encapsulating optional Web Speech API dictation with graceful browser fallback notice.
 * @param onTranscript - Callback invoked with recognized speech transcript.
 */
export function useVoiceDictation(onTranscript: (text: string) => void) {
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "hi-IN" | "bn-IN">("en-IN");
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const toggleVoice = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const win = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
    if (!Ctor) {
      setVoiceNotice("Browser Web Speech API is unavailable here. Use text entry or sample messages.");
      return;
    }
    setVoiceNotice("Using browser speech recognition (audio may be processed by browser vendor speech service).");
    const rec = new Ctor();
    rec.lang = voiceLang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      const text = Array.from({ length: ev.results.length })
        .map((_, i) => ev.results[i][0].transcript)
        .join(" ")
        .trim();
      onTranscript(text);
    };
    rec.onerror = () => {
      setIsListening(false);
      setVoiceNotice("Speech recognition permission denied or unavailable.");
    };
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  return { voiceLang, setVoiceLang, isListening, voiceNotice, toggleVoice };
}
