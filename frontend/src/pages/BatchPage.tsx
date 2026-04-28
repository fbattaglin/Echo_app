// filepath: frontend/src/pages/BatchPage.tsx
import {
  useState,
  useRef,
  type DragEvent,
  type ChangeEvent,
} from "react";
import { Upload, FileSpreadsheet, Download, X } from "lucide-react";
import { enqueueBatch, audioUrl } from "../api/client";
import { useFormJob } from "../hooks/useFormJob";
import { useExcelPreview } from "../hooks/useExcelPreview";
import { VoiceConfig } from "../components/VoiceConfig";
import { JobProgress } from "../components/JobProgress";

function buildRowIndices(
  mode: "all" | "manual",
  rowCount: number,
  selected: Set<number>,
  rangeSpec: string,
): string | undefined {
  if (mode === "all") return undefined;
  if (rowCount <= 50) {
    if (selected.size === 0 || selected.size === rowCount) return undefined;
    return Array.from(selected).sort((a, b) => a - b).join(",");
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
  const [rowMode, setRowMode] = useState<"all" | "manual">("all");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rangeSpec, setRangeSpec] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const preview = useExcelPreview();
  const { loading, submitError, job, jobId, submit } = useFormJob();

  const busy = loading || (job.status !== null && !job.done);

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
    else if (speaker) fd.append("speaker", speaker);
    if (rowIndices) fd.append("row_indices", rowIndices);

    await submit(() => enqueueBatch(fd));
  };

  const inputClass =
    "w-full px-3 py-2 rounded-md border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-surface rounded-xl border border-border shadow-subtle p-6 space-y-5">
        {/* File drop zone */}
        {!file ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-2 p-10 rounded-lg
                        border-2 border-dashed cursor-pointer transition-colors
                        ${dragOver ? "border-primary-500 bg-primary-50" : "border-border hover:border-primary-400 hover:bg-primary-50/50"}`}
          >
            <FileSpreadsheet className="text-primary-500" size={36} />
            <p className="text-sm font-medium text-[var(--color-text)]">
              Drop an .xlsx file here, or click to browse
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={onFileInput}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-primary-100 bg-primary-50">
            <Upload size={14} className="text-primary-600 flex-shrink-0" />
            <span className="flex-1 text-sm text-primary-600 truncate">{file.name}</span>
            <button onClick={clearFile} className="text-primary-600 hover:text-primary-700">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Preview loading */}
        {preview.isPending && (
          <p className="text-sm text-[var(--color-text-muted)]">Reading file…</p>
        )}

        {/* Column selector */}
        {preview.data && (
          <>
            <div>
              <label className="text-sm font-medium block mb-1">Text column</label>
              <select
                value={column}
                onChange={(e) => setColumn(e.target.value)}
                className={inputClass}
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
                <span className="font-medium">Rows</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={rowMode === "all"}
                    onChange={() => setRowMode("all")}
                  />
                  All ({preview.data.row_count})
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={rowMode === "manual"}
                    onChange={() => setRowMode("manual")}
                  />
                  Select
                </label>
              </div>

              {rowMode === "manual" && (
                <>
                  {preview.data.row_count <= 50 && preview.data.all_rows ? (
                    <div className="max-h-48 overflow-y-auto border border-border rounded-md divide-y divide-border">
                      {preview.data.all_rows.map((row, idx) => (
                        <label
                          key={idx}
                          className="flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer hover:bg-surface-subtle"
                        >
                          <input
                            type="checkbox"
                            checked={selected.has(idx)}
                            onChange={() => toggleRow(idx)}
                          />
                          <span className="text-[var(--color-text-muted)] w-6 text-right">{idx}</span>
                          <span className="truncate">{Object.values(row)[0]}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)] block mb-1">
                        Row range (e.g. <code>0-49</code>) or comma list (<code>0,2,5</code>)
                      </label>
                      <input
                        type="text"
                        value={rangeSpec}
                        onChange={(e) => setRangeSpec(e.target.value)}
                        placeholder="0-49"
                        className={inputClass}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Preview table */}
            {preview.data.preview.length > 0 && (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="text-xs w-full">
                  <thead className="bg-surface-subtle">
                    <tr>
                      {preview.data.columns.map((c) => (
                        <th key={c} className="px-3 py-2 text-left font-medium">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.data.preview.map((row, i) => (
                      <tr key={i} className="border-t border-border">
                        {preview.data!.columns.map((c) => (
                          <td key={c} className="px-3 py-1.5 max-w-[200px] truncate">{row[c]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Voice config */}
        <VoiceConfig
          language={language}
          onLanguageChange={setLanguage}
          speaker={speaker}
          onSpeakerChange={setSpeaker}
          speakerFile={speakerFile}
          onSpeakerFileChange={setSpeakerFile}
        />

        {submitError && <p className="text-sm text-error-600">{submitError}</p>}

        <button
          onClick={() => void handleSubmit()}
          disabled={busy || !file || !column}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-md
                     bg-primary-600 text-white text-sm font-medium
                     hover:bg-primary-700 disabled:opacity-40 transition-colors"
        >
          <FileSpreadsheet size={16} />
          {busy ? "Processing…" : "Generate batch MP3s"}
        </button>
      </div>

      {/* Progress / download */}
      {job.status !== null && (
        <div className="bg-surface rounded-xl border border-border shadow-subtle p-6 space-y-4">
          {(!job.done || job.status === "error") && <JobProgress job={job} />}
          {job.done && job.status === "done" && jobId && (
            <a
              href={audioUrl(jobId)}
              download={`echo_batch_${jobId}.zip`}
              className="flex items-center justify-center gap-2 py-2.5 rounded-md
                         bg-success-600 text-white text-sm font-medium hover:opacity-90"
            >
              <Download size={16} />
              Download ZIP
            </a>
          )}
        </div>
      )}
    </div>
  );
}
