// filepath: frontend/src/components/VoiceConfig.tsx
import { useRef, useState, type ChangeEvent } from "react";
import { Upload, X, Loader2, Mic, Palette } from "lucide-react";
import { useSpeakers } from "../hooks/useSpeakers";
import { useToast } from "../hooks/useToast";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "ru", label: "Russian" },
  { code: "zh-cn", label: "Chinese" },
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
  voicePrompt: string;
  onVoicePromptChange: (prompt: string) => void;
}

const LABEL = "text-sm font-medium text-[var(--color-text)] block mb-1.5";
const SELECT =
  "w-full px-3 py-2 rounded-md border border-border bg-surface text-sm " +
  "focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent " +
  "transition-shadow duration-150";

type Tab = "preset" | "clone" | "design";

export function VoiceConfig({
  language,
  onLanguageChange,
  speaker,
  onSpeakerChange,
  speakerFile,
  onSpeakerFileChange,
  voicePrompt,
  onVoicePromptChange,
}: Props) {
  const { data: speakers = [], isLoading, isError, error } = useSpeakers();
  const { addToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [tab, setTab] = useState<Tab>(() => {
    if (speakerFile) return "clone";
    if (voicePrompt) return "design";
    return "preset";
  });

  const handleTabChange = (t: Tab) => {
    setTab(t);
    if (t === "preset") {
      onSpeakerFileChange(null);
      onVoicePromptChange("");
    } else if (t === "clone") {
      onSpeakerChange("");
      onVoicePromptChange("");
    } else if (t === "design") {
      onSpeakerChange("");
      onSpeakerFileChange(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const tabs: Tab[] = ["preset", "clone", "design"];
    let next = idx;
    if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
    else return;
    e.preventDefault();
    handleTabChange(tabs[next]);
    tabRefs.current[next]?.focus();
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    if (file.size > 10 * MB) {
      addToast(
        "File is over 10 MB — voice cloning works best with a 6–10 second sample.",
        "error",
      );
    }
    onSpeakerFileChange(file);
    onSpeakerChange("");
    onVoicePromptChange("");
  };

  const clearFile = () => {
    onSpeakerFileChange(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      {/* AI warm-up notice */}
      {isLoading && (
        <div className="animate-slide-up flex items-start gap-3 px-3 py-3 rounded-lg
                        bg-primary-50 border border-primary-100 text-xs text-primary-600">
          <Loader2 size={14} className="animate-spin flex-shrink-0 mt-0.5" aria-hidden />
          <div className="space-y-0.5">
            <p className="font-semibold">Warming up AI engine…</p>
            <p className="opacity-75 leading-relaxed">
              Loading the TTS model — this may take a minute on the first run.
            </p>
          </div>
        </div>
      )}

      {/* Error notice */}
      {isError && (
        <div className="animate-slide-up flex items-start gap-3 px-3 py-3 rounded-lg
                        bg-error-50 border border-error-100 text-xs text-error-600">
          <div className="space-y-0.5">
            <p className="font-semibold">Engine failed to load</p>
            <p className="opacity-75 leading-relaxed">
              {error instanceof Error ? error.message : "Could not connect to the backend or download the model. Check the server logs."}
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

      {/* Voice Source Tabs */}
      <div>
        <label className={LABEL}>Voice Configuration</label>
        <div className="p-1 bg-surface-subtle border border-border rounded-lg flex gap-1" role="tablist">
          {(["preset", "clone", "design"] as Tab[]).map((t, idx) => {
            const labels = { preset: "Preset", clone: "Clone", design: "Design" };
            const icons = {
              preset: <Mic size={14} aria-hidden />,
              clone: <Upload size={14} aria-hidden />,
              design: <Palette size={14} aria-hidden />
            };
            const isActive = tab === t;
            return (
              <button
                key={t}
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                ref={(el) => (tabRefs.current[idx] = el)}
                onClick={() => handleTabChange(t)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md
                            transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500
                            ${isActive
                              ? "bg-surface text-primary-600 shadow-sm border border-border"
                              : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-surface-subtle"
                            }`}
              >
                {icons[t]}
                {labels[t]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Panels */}
      <div className="min-h-[72px] transition-all duration-300">
        {/* Preset Tab */}
        {tab === "preset" && (
          <div role="tabpanel" className="animate-slide-up space-y-1">
            <select
              id="vc-speaker"
              value={speaker}
              onChange={(e) => onSpeakerChange(e.target.value)}
              className={`${SELECT} disabled:opacity-50 disabled:cursor-not-allowed`}
              disabled={isLoading}
              aria-label="Preset speaker"
            >
              <option value="">{isLoading ? "Loading speakers…" : "Auto-select"}</option>
              {speakers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <p className="text-xs text-[var(--color-text-muted)] mt-1.5">
              Select a pre-trained voice from the library.
            </p>
          </div>
        )}

        {/* Clone Tab */}
        {tab === "clone" && (
          <div role="tabpanel" className="animate-slide-up space-y-1">
            {speakerFile ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-primary-100
                              bg-primary-50 text-sm text-primary-600">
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
                           border-border cursor-pointer bg-surface
                           hover:border-primary-500 hover:bg-primary-50
                           focus-within:ring-2 focus-within:ring-primary-500 focus-within:border-transparent
                           text-sm text-[var(--color-text-muted)] transition-all duration-200"
              >
                <Upload size={14} aria-hidden />
                <span>Upload voice sample (WAV/MP3, 6–10s)</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".wav,.mp3,audio/wav,audio/mpeg"
                  className="sr-only"
                  onChange={handleFile}
                />
              </label>
            )}
            <p className="text-xs text-[var(--color-text-muted)] mt-1.5">
              Upload a clear, noise-free audio sample to clone a voice.
            </p>
          </div>
        )}

        {/* Design Tab */}
        {tab === "design" && (
          <div role="tabpanel" className="animate-slide-up space-y-1">
            <textarea
              id="vc-design"
              value={voicePrompt}
              onChange={(e) => onVoicePromptChange(e.target.value)}
              placeholder="e.g., A deep, raspy male voice speaking calmly"
              maxLength={200}
              rows={2}
              className={`w-full px-3 py-2 rounded-md border border-border bg-surface text-sm resize-none
                          focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent
                          transition-shadow duration-150`}
              aria-label="Voice design prompt"
            />
            <div className="flex justify-between items-center mt-1.5">
              <p className="text-xs text-[var(--color-text-muted)]">
                Describe the voice characteristics to generate it from scratch.
              </p>
              <span className={`text-xs tabular-nums ${voicePrompt.length >= 200 ? "text-error-600" : "text-[var(--color-text-muted)]"}`}>
                {voicePrompt.length} / 200
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
