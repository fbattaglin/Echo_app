// filepath: frontend/src/components/VoiceConfig.tsx
import { useRef, type ChangeEvent } from "react";
import { Upload, X } from "lucide-react";
import { useSpeakers } from "../hooks/useSpeakers";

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

export function VoiceConfig({
  language,
  onLanguageChange,
  speaker,
  onSpeakerChange,
  speakerFile,
  onSpeakerFileChange,
}: Props) {
  const { data: speakers = [], isLoading } = useSpeakers();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file) {
      if (file.size > 10 * MB) {
        alert("Warning: file is over 10 MB. XTTS works best with 6–10s samples.");
      }
      onSpeakerFileChange(file);
      onSpeakerChange(""); // mutually exclusive
    }
  };

  const clearFile = () => {
    onSpeakerFileChange(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const selectLabel = `text-sm font-medium text-[var(--color-text)] block mb-1`;
  const selectClass = `w-full px-3 py-2 rounded-md border border-border bg-surface
                       text-sm focus:outline-none focus:ring-2 focus:ring-primary-500`;

  return (
    <div className="space-y-4">
      {/* Language */}
      <div>
        <label className={selectLabel}>Language</label>
        <select
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          className={selectClass}
        >
          {LANGUAGES.map(({ code, label }) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Speaker — built-in OR voice clone (mutually exclusive) */}
      {!speakerFile && (
        <div>
          <label className={selectLabel}>Built-in speaker</label>
          <select
            value={speaker}
            onChange={(e) => onSpeakerChange(e.target.value)}
            className={selectClass}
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
        <label className={selectLabel}>Voice clone (WAV / MP3, 6–10 s)</label>
        {speakerFile ? (
          <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-primary-100
                          bg-primary-50 text-sm text-primary-600">
            <span className="flex-1 truncate">{speakerFile.name}</span>
            <button onClick={clearFile} className="flex-shrink-0 hover:text-primary-700">
              <X size={14} />
            </button>
          </div>
        ) : (
          <label
            className="flex items-center gap-2 px-3 py-2 rounded-md border border-dashed
                       border-border cursor-pointer hover:border-primary-500 hover:bg-primary-50
                       text-sm text-[var(--color-text-muted)] transition-colors"
          >
            <Upload size={14} />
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
