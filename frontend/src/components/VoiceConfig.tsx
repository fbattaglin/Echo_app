// filepath: frontend/src/components/VoiceConfig.tsx
import { useRef, type ChangeEvent } from "react";
import { Upload, X, Loader2 } from "lucide-react";
import { useSpeakers } from "../hooks/useSpeakers";
import { useToast } from "../hooks/useToast";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "pl", label: "Polish" },
  { code: "tr", label: "Turkish" },
  { code: "ru", label: "Russian" },
  { code: "nl", label: "Dutch" },
  { code: "cs", label: "Czech" },
  { code: "ar", label: "Arabic" },
  { code: "zh-cn", label: "Chinese (Simplified)" },
  { code: "hu", label: "Hungarian" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
];

const MB = 1024 * 1024;

interface Props {
  language: string;
  onLanguageChange: (lang: string) => void;
  speaker: string;
  onSpeakerChange: (speaker: string) => void;
  speakerFile: File | null;
  onSpeakerFileChange: (file: File | null) => void;
}

const LABEL = "text-sm font-medium text-[var(--color-text)] block mb-1.5";
const SELECT =
  "w-full px-3 py-2 rounded-md border border-border bg-surface text-sm " +
  "focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent " +
  "transition-shadow duration-150";

export function VoiceConfig({
  language,
  onLanguageChange,
  speaker,
  onSpeakerChange,
  speakerFile,
  onSpeakerFileChange,
}: Props) {
  const { data: speakers = [], isLoading } = useSpeakers();
  const { addToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    if (file.size > 10 * MB) {
      addToast(
        "File is over 10 MB — XTTS works best with a 6–10 second sample.",
        "error",
      );
    }
    onSpeakerFileChange(file);
    onSpeakerChange(""); // speaker_wav ↔ speaker are mutually exclusive
  };

  const clearFile = () => {
    onSpeakerFileChange(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      {/* AI warm-up notice — shown while speakers are loading */}
      {isLoading && (
        <div className="animate-slide-up flex items-start gap-3 px-3 py-3 rounded-lg
                        bg-primary-50 border border-primary-100 text-xs text-primary-600">
          <Loader2 size={14} className="animate-spin flex-shrink-0 mt-0.5" aria-hidden />
          <div className="space-y-0.5">
            <p className="font-semibold">Warming up AI engine…</p>
            <p className="opacity-75 leading-relaxed">
              Loading voice models — this may take up to a minute on the first run.
            </p>
          </div>
        </div>
      )}

      {/* Language */}
      <div>
        <label className={LABEL} htmlFor="vc-language">Language</label>
        <select
          id="vc-language"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          className={SELECT}
        >
          {LANGUAGES.map(({ code, label }) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Built-in speaker — hidden when voice clone is active */}
      {!speakerFile && (
        <div>
          <label className={LABEL} htmlFor="vc-speaker">Built-in speaker</label>
          <select
            id="vc-speaker"
            value={speaker}
            onChange={(e) => onSpeakerChange(e.target.value)}
            className={`${SELECT} disabled:opacity-50 disabled:cursor-not-allowed`}
            disabled={isLoading}
          >
            <option value="">{isLoading ? "Loading speakers…" : "Auto-select"}</option>
            {speakers.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Voice clone upload */}
      <div>
        <label className={LABEL}>Voice clone <span className="font-normal text-[var(--color-text-muted)]">(WAV / MP3, 6–10 s)</span></label>
        {speakerFile ? (
          <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-primary-100
                          bg-primary-50 text-sm text-primary-600 animate-slide-up">
            <Upload size={14} className="flex-shrink-0" aria-hidden />
            <span className="flex-1 truncate">{speakerFile.name}</span>
            <button
              onClick={clearFile}
              aria-label="Remove voice clone file"
              className="flex-shrink-0 hover:text-primary-700 transition-colors
                         focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <label
            className="flex items-center gap-2 px-3 py-2.5 rounded-md border border-dashed
                       border-border cursor-pointer
                       hover:border-primary-500 hover:bg-primary-50
                       focus-within:ring-2 focus-within:ring-primary-500 focus-within:border-transparent
                       text-sm text-[var(--color-text-muted)] transition-all duration-200"
          >
            <Upload size={14} aria-hidden />
            <span>Upload voice sample</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".wav,.mp3,audio/wav,audio/mpeg"
              className="sr-only"
              onChange={handleFile}
            />
          </label>
        )}
      </div>
    </div>
  );
}
