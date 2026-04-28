// filepath: frontend/src/pages/SynthesizePage.tsx
import { useState } from "react";
import { Mic } from "lucide-react";
import { enqueueSynthesize } from "../api/client";
import { useFormJob } from "../hooks/useFormJob";
import { VoiceConfig } from "../components/VoiceConfig";
import { JobProgress } from "../components/JobProgress";
import { AudioPlayer } from "../components/AudioPlayer";

const MAX_CHARS = 10_000;

export function SynthesizePage() {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("en");
  const [speaker, setSpeaker] = useState("");
  const [speakerFile, setSpeakerFile] = useState<File | null>(null);
  const { loading, submitError, job, jobId, submit } = useFormJob();

  const charCount = text.length;
  const overLimit = charCount > MAX_CHARS;
  const busy = loading || (job.status !== null && !job.done);

  const handleSubmit = async () => {
    const fd = new FormData();
    fd.append("text", text);
    fd.append("language", language);
    if (speakerFile) {
      fd.append("speaker_wav", speakerFile, speakerFile.name);
    } else if (speaker) {
      fd.append("speaker", speaker);
    }
    await submit(() => enqueueSynthesize(fd));
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-surface rounded-xl border border-border shadow-subtle p-6 space-y-4">
        {/* Text input */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              Text to synthesise
            </label>
            <span className={`text-xs ${overLimit ? "text-error-600 font-semibold" : "text-[var(--color-text-muted)]"}`}>
              {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
            </span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder="Type or paste your text here…"
            className={`w-full px-3 py-2 rounded-md border bg-surface text-sm resize-none
                        focus:outline-none focus:ring-2 focus:ring-primary-500
                        ${overLimit ? "border-error-600" : "border-border"}`}
          />
        </div>

        {/* Voice config */}
        <VoiceConfig
          language={language}
          onLanguageChange={setLanguage}
          speaker={speaker}
          onSpeakerChange={setSpeaker}
          speakerFile={speakerFile}
          onSpeakerFileChange={setSpeakerFile}
        />

        {/* Submit */}
        {submitError && (
          <p className="text-sm text-error-600">{submitError}</p>
        )}
        <button
          onClick={() => void handleSubmit()}
          disabled={busy || !text.trim() || overLimit}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-md
                     bg-primary-600 text-white text-sm font-medium
                     hover:bg-primary-700 disabled:opacity-40 transition-colors"
        >
          <Mic size={16} />
          {busy ? "Synthesizing…" : "Synthesize"}
        </button>
      </div>

      {/* Progress / result */}
      {job.status !== null && (
        <div className="bg-surface rounded-xl border border-border shadow-subtle p-6 space-y-4">
          {!job.done || job.status === "error" ? (
            <JobProgress job={job} />
          ) : null}
          {job.done && job.status === "done" && jobId && (
            <AudioPlayer jobId={jobId} />
          )}
        </div>
      )}
    </div>
  );
}
