// filepath: frontend/src/pages/BatchPage.tsx
import {
  useEffect,
  useState,
  useRef,
  type DragEvent,
  type ChangeEvent,
} from "react";
import { FileSpreadsheet, Download, X, Loader2 } from "lucide-react";
import { enqueueBatch, audioUrl } from "../api/client";
import { useFormJob } from "../hooks/useFormJob";
import { useExcelPreview } from "../hooks/useExcelPreview";
import { VoiceConfig } from "../components/VoiceConfig";
import { JobProgress } from "../components/JobProgress";
import { useToast } from "../hooks/useToast";

const INPUT =
  "w-full px-3 py-2 rounded-md border border-border bg-surface text-sm " +
  "focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent " +
  "transition-shadow duration-150";

function buildRowIndices(
  mode: "all" | "manual",
  rowCount: number,
  selected: Set<number>,
  rangeSpec: string,
): string | undefined {
  if (mode === "all") return undefined;
  if (rowCount <= 50) {
    if (selected.size === 0 || selected.size === rowCount) return undefined;
    return Array.from(selected)
      .sort((a, b) => a - b)
      .join(",");
  }
  const trimmed = rangeSpec.trim();
  return trimmed || undefined;
}

export function BatchPage() {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [column, setColumn] = useState("");
  const [language, setLanguage] = useState("en");
  const [speaker, setSpeaker] = useState("");
  const [speakerFile, setSpeakerFile] = useState<File | null>(null);
  const [voicePrompt, setVoicePrompt] = useState("");
  const [rowMode, setRowMode] = useState<"all" | "manual">("all");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rangeSpec, setRangeSpec] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const preview = useExcelPreview();
  const { loading, submitError, job, jobId, submit } = useFormJob();
  const { addToast } = useToast();

  // Use jobId (not job.status) so the button stays disabled in the window between
  // HTTP response (jobId set) and the first WebSocket message arriving (status still null).
  const busy = loading || (jobId !== null && !job.done);

  // Surface errors as toasts rather than inline text
  useEffect(() => {
    if (submitError) addToast(submitError, "error");
  }, [submitError, addToast]);

  useEffect(() => {
    if (job.error_message && job.done) addToast(job.error_message, "error");
  }, [job.error_message, job.done, addToast]);

  const handleFile = (f: File) => {
    setFile(f);
    setColumn("");
    setSelected(new Set());
    setRangeSpec("");
    preview.mutate(f);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const onFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const clearFile = () => {
    setFile(null);
    preview.reset();
    setColumn("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const toggleRow = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!file || !column) return;
    const rowCount = preview.data?.row_count ?? 0;
    const rowIndices = buildRowIndices(rowMode, rowCount, selected, rangeSpec);

    const fd = new FormData();
    fd.append("file", file, file.name);
    fd.append("column", column);
    fd.append("language", language);
    if (speakerFile) fd.append("speaker_wav", speakerFile, speakerFile.name);
    else if (voicePrompt) fd.append("voice_prompt", voicePrompt);
    else if (speaker) fd.append("speaker", speaker);
    if (rowIndices) fd.append("row_indices", rowIndices);

    await submit(() => enqueueBatch(fd));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-surface rounded-xl border border-border shadow-subtle p-6 space-y-5">

        {/* ── File drop zone ─────────────────────────────────────────────── */}
        {!file ? (
          <div
            role="button"
            tabIndex={0}
            aria-label="Drop spreadsheet or click to browse"
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragEnter={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-3 p-10 rounded-lg
                        border-2 border-dashed cursor-pointer
                        transition-all duration-200 outline-none
                        focus-visible:ring-2 focus-visible:ring-primary-500
                        ${
                          dragOver
                            ? "border-primary-500 bg-primary-50 scale-[1.01]"
                            : "border-border hover:border-primary-400 hover:bg-primary-50/60"
                        }`}
          >
            <FileSpreadsheet
              size={36}
              className={`transition-colors duration-200 ${dragOver ? "text-primary-600" : "text-primary-400"}`}
            />
            <div className="text-center">
              <p className={`text-sm font-medium transition-colors duration-200 ${dragOver ? "text-primary-600" : "text-[var(--color-text)]"}`}>
                {dragOver ? "Release to upload" : "Drop an .xlsx file here"}
              </p>
              {!dragOver && (
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">or click to browse</p>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={onFileInput}
            />
          </div>
        ) : (
          <div className="animate-slide-up flex items-center gap-2 px-3 py-2.5 rounded-lg
                          border border-primary-100 bg-primary-50">
            <FileSpreadsheet size={14} className="text-primary-600 flex-shrink-0" aria-hidden />
            <span className="flex-1 text-sm text-primary-600 truncate font-medium">{file.name}</span>
            <button
              onClick={clearFile}
              aria-label="Remove file"
              className="text-primary-600 hover:text-primary-700 transition-colors
                         focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* ── Preview loading indicator ───────────────────────────────────── */}
        {preview.isPending && (
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
            <Loader2 size={14} className="animate-spin" aria-hidden />
            <span>Reading file…</span>
          </div>
        )}

        {/* ── Column selector + row picker + preview table ───────────────── */}
        {preview.data && (
          <div className="animate-slide-up space-y-4">
            {/* Column */}
            <div>
              <label htmlFor="batch-column" className="text-sm font-medium block mb-1.5">
                Text column
              </label>
              <select
                id="batch-column"
                value={column}
                onChange={(e) => setColumn(e.target.value)}
                className={INPUT}
              >
                <option value="">Select column…</option>
                {preview.data.columns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Row selection */}
            <div className="space-y-2">
              <div className="flex items-center gap-4 text-sm">
                <span className="font-medium text-[var(--color-text)]">Rows</span>
                <label className="flex items-center gap-1.5 cursor-pointer text-[var(--color-text-muted)]">
                  <input
                    type="radio"
                    name="row-mode"
                    checked={rowMode === "all"}
                    onChange={() => setRowMode("all")}
                    className="accent-primary-600"
                  />
                  All ({preview.data.row_count.toLocaleString()})
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-[var(--color-text-muted)]">
                  <input
                    type="radio"
                    name="row-mode"
                    checked={rowMode === "manual"}
                    onChange={() => setRowMode("manual")}
                    className="accent-primary-600"
                  />
                  Select
                </label>
              </div>

              {rowMode === "manual" && (
                <>
                  {preview.data.row_count <= 50 && preview.data.all_rows ? (
                    <div className="max-h-48 overflow-y-auto border border-border rounded-lg divide-y divide-border">
                      {preview.data.all_rows.map((row, idx) => (
                        <label
                          key={idx}
                          className="flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer
                                     hover:bg-surface-subtle transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={selected.has(idx)}
                            onChange={() => toggleRow(idx)}
                            className="accent-primary-600"
                          />
                          <span className="text-[var(--color-text-muted)] w-6 text-right tabular-nums">
                            {idx}
                          </span>
                          <span className="truncate">{Object.values(row)[0]}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="batch-range"
                        className="text-xs text-[var(--color-text-muted)] block mb-1.5"
                      >
                        Row range (e.g. <code className="bg-surface-subtle px-1 rounded">0-49</code>) or comma list (
                        <code className="bg-surface-subtle px-1 rounded">0,2,5</code>)
                      </label>
                      <input
                        id="batch-range"
                        type="text"
                        value={rangeSpec}
                        onChange={(e) => setRangeSpec(e.target.value)}
                        placeholder="0-49"
                        className={INPUT}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Preview table */}
            {preview.data.preview.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="text-xs w-full">
                  <thead className="bg-surface-subtle">
                    <tr>
                      {preview.data.columns.map((c) => (
                        <th key={c} className="px-3 py-2 text-left font-semibold text-[var(--color-text)]">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.data.preview.map((row, i) => (
                      <tr key={i} className="border-t border-border hover:bg-surface-subtle transition-colors">
                        {preview.data!.columns.map((c) => (
                          <td key={c} className="px-3 py-1.5 max-w-[200px] truncate text-[var(--color-text-muted)]">
                            {row[c]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── Voice config ────────────────────────────────────────────────── */}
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

        {/* ── Submit ──────────────────────────────────────────────────────── */}
        <button
          onClick={() => void handleSubmit()}
          disabled={busy || !file || !column}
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
            <FileSpreadsheet size={15} aria-hidden />
          )}
          {busy ? "Processing…" : "Generate batch MP3s"}
        </button>
      </div>

      {/* ── Progress / download ─────────────────────────────────────────── */}
      {job.status !== null && (
        <div className="animate-slide-up bg-surface rounded-xl border border-border shadow-subtle p-6 space-y-4">
          {(!job.done || job.status === "error") && <JobProgress job={job} />}
          {job.done && job.status === "done" && jobId && (
            <a
              href={audioUrl(jobId)}
              download={`echo_batch_${jobId}.zip`}
              className="flex items-center justify-center gap-2 py-2.5 rounded-md
                         bg-success-600 text-white text-sm font-medium
                         hover:opacity-90 active:opacity-80 transition-opacity
                         focus:outline-none focus-visible:ring-2 focus-visible:ring-success-600 focus-visible:ring-offset-2"
            >
              <Download size={15} aria-hidden />
              Download ZIP
            </a>
          )}
        </div>
      )}
    </div>
  );
}
