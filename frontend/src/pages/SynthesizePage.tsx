// filepath: frontend/src/pages/SynthesizePage.tsx
import { useEffect, useState } from "react";
import { Mic, Loader2 } from "lucide-react";
import { enqueueSynthesize } from "../api/client";
import { useFormJob } from "../hooks/useFormJob";
import { VoiceConfig } from "../components/VoiceConfig";
import { JobProgress } from "../components/JobProgress";
import { AudioPlayer } from "../components/AudioPlayer";
import { useToast } from "../hooks/useToast";

const MAX_CHARS = 10_000;
const WARN_CHARS = 9_000;

/** Subtle waveform placeholder — structural stand-in before audio is ready */
function AudioPlaceholder() {
  const bars = [6, 12, 20, 14, 24, 18, 10, 22, 16, 8, 26, 18, 14, 20, 10, 6, 22, 16, 20, 10];
  return (
    <div className="flex flex-col items-center justify-center py-8 gap-3 select-none">
      <svg width="180" height="36" viewBox="0 0 180 36" fill="none" aria-hidden>
        {bars.map((h, i) => (
          <rect
            key={i}
            x={i * 9 + 2}
            y={(36 - h) / 2}
            width={5}
            height={h}
            rx={2.5}
            className="fill-border"
          />
        ))}
      </svg>
      <p className="text-xs text-[var(--color-text-muted)]">
        Synthesized audio will appear here
      </p>
    </div>
  );
}

export function SynthesizePage() {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("en");
  const [speaker, setSpeaker] = useState("");
  const [speakerFile, setSpeakerFile] = useState<File | null>(null);
  const [voicePrompt, setVoicePrompt] = useState("");
  const { loading, submitError, job, jobId, submit } = useFormJob();
  const { addToast } = useToast();

  // Surface submit errors as toasts so the form layout stays clean
  useEffect(() => {
    if (submitError) addToast(submitError, "error");
  }, [submitError, addToast]);

  // Surface terminal job errors as toasts
  useEffect(() => {
    if (job.error_message && job.done) addToast(job.error_message, "error");
  }, [job.error_message, job.done, addToast]);

  const charCount = text.length;
  const overLimit = charCount > MAX_CHARS;
  const nearLimit = charCount >= WARN_CHARS && !overLimit;
  const busy = loading || (job.status !== null && !job.done);
  const hasResult = job.status !== null;

  const charCounterClass = overLimit
    ? "text-error-600 font-semibold"
    : nearLimit
      ? "text-warning-500 font-medium"
      : "text-[var(--color-text-muted)]";

  const textareaRingClass = overLimit
    ? "border-error-600 focus:ring-error-600"
    : nearLimit
      ? "border-warning-500 focus:ring-warning-500"
      : "border-border focus:ring-primary-500";

  const handleSubmit = async () => {
    const fd = new FormData();
    fd.append("text", text);
    fd.append("language", language);
    if (speakerFile) {
      fd.append("speaker_wav", speakerFile, speakerFile.name);
    } else if (voicePrompt) {
      fd.append("voice_prompt", voicePrompt);
    } else if (speaker) {
      fd.append("speaker", speaker);
    }
    await submit(() => enqueueSynthesize(fd));
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Configuration card */}
      <div className="bg-surface rounded-xl border border-border shadow-subtle p-6 space-y-5">
        {/* Text input */}
        <div>
          <div className="flex justify-between items-baseline mb-1.5">
            <label
              htmlFor="synth-text"
              className="text-sm font-medium text-[var(--color-text)]"
            >
              Text to synthesise
            </label>
            <span
              className={`text-xs tabular-nums transition-colors duration-200 ${charCounterClass}`}
              aria-live="polite"
              aria-label={`${charCount} of ${MAX_CHARS} characters`}
            >
              {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
            </span>
          </div>
          <textarea
            id="synth-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder="Type or paste your text here…"
            className={`w-full px-3 py-2.5 rounded-md border bg-surface text-sm resize-none
                        focus:outline-none focus:ring-2 focus:border-transparent
                        transition-shadow duration-150 ${textareaRingClass}`}
          />
          {overLimit && (
            <p className="mt-1.5 text-xs text-error-600">
              Text exceeds {MAX_CHARS.toLocaleString()} characters — please trim before synthesising.
            </p>
          )}
        </div>

        {/* Voice configuration */}
        <VoiceConfig
          language={language}
          onLanguageChange={setLanguage}
          speaker={speaker}
          onSpeakerChange={setSpeaker}
          speakerFile={speakerFile}
          onSpeakerFileChange={setSpeakerFile}
          voicePrompt={voicePrompt}
          onVoicePromptChange={setVoicePrompt}
        />

        {/* Submit */}
        <button
          onClick={() => void handleSubmit()}
          disabled={busy || !text.trim() || overLimit}
          aria-busy={busy}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-md
                     bg-primary-600 text-white text-sm font-medium
                     hover:bg-primary-700 active:bg-primary-900
                     disabled:opacity-50 disabled:cursor-not-allowed
                     transition-all duration-200
                     focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        >
          {busy ? (
            <Loader2 size={15} className="animate-spin" aria-hidden />
          ) : (
            <Mic size={15} aria-hidden />
          )}
          {busy ? "Synthesizing…" : "Synthesize"}
        </button>
      </div>

      {/* Result card — always rendered to maintain structural layout integrity */}
      <div
        className={`bg-surface rounded-xl border border-border shadow-subtle p-6
                    ${hasResult ? "animate-slide-up" : ""}`}
      >
        {!hasResult && <AudioPlaceholder />}

        {hasResult && (
          <div className="space-y-4">
            {(!job.done || job.status === "error") && <JobProgress job={job} />}
            {job.done && job.status === "done" && jobId && (
              <div className="animate-slide-up">
                <AudioPlayer jobId={jobId} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
