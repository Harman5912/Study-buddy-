import {
  AlertCircle,
  BookOpen,
  FileText,
  Loader2,
  Plug,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { countWords } from '../utils/chunker';
import { extractStudyFile } from '../utils/pdfExtractor';

interface NotesInputCardProps {
  notesText: string;
  sourceFileName: string | null;
  onChangeNotes: (text: string, fileName?: string | null) => void;
  onUseSampleNotes: () => void;
  onMakeStudyPack: () => void;
  onOpenConnect: () => void;
  isAIConnected: boolean;
  aiBrainName: string;
  isGenerating: boolean;
}

export function NotesInputCard({
  notesText,
  sourceFileName,
  onChangeNotes,
  onUseSampleNotes,
  onMakeStudyPack,
  onOpenConnect,
  isAIConnected,
  aiBrainName,
  isGenerating,
}: NotesInputCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileWarning, setFileWarning] = useState<string | null>(null);

  const words = countWords(notesText);

  async function processFile(file: File) {
    setFileError(null);
    setFileWarning(null);
    setIsReadingFile(true);
    try {
      const result = await extractStudyFile(file);
      onChangeNotes(result.text, result.fileName);
      if (result.warning) {
        setFileWarning(result.warning);
      }
    } catch (err) {
      setFileError(
        err instanceof Error ? err.message : 'Could not read that file. Try pasting your notes instead.'
      );
    } finally {
      setIsReadingFile(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    e.target.value = '';
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  }

  const handlePrimaryClick = () => {
    if (!isAIConnected) {
      onOpenConnect();
      return;
    }
    onMakeStudyPack();
  };

  const canGenerate = isAIConnected ? notesText.trim().length >= 30 && !isGenerating && !isReadingFile : true;

  return (
    <section
      aria-labelledby="study-input-heading"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
        <div>
          <h1
            id="study-input-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance"
          >
            Turn your notes into a study pack
          </h1>
          <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300 max-w-2xl">
            Paste class notes or upload a PDF or text file. Your AI brain will build topics, a summary, flashcards, a quiz, and what to revise first.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFileError(null);
            setFileWarning(null);
            onUseSampleNotes();
          }}
          disabled={isGenerating}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <span>Try with sample notes</span>
        </button>
      </div>

      {/* Unboxed metadata row */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-slate-400 mb-3">
        <span>
          AI brain:{' '}
          <button
            type="button"
            onClick={onOpenConnect}
            className="font-semibold text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 underline underline-offset-2"
          >
            {isAIConnected ? aiBrainName : 'Not connected yet'}
          </button>
        </span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{words.toLocaleString()} words</span>
        {sourceFileName && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="truncate max-w-[200px]">{sourceFileName}</span>
            </span>
          </>
        )}
      </div>

      {/* Textarea + Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border transition-colors ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/60'
        }`}
      >
        <label htmlFor="notes-textarea" className="sr-only">
          Your study notes
        </label>
        <textarea
          id="notes-textarea"
          rows={8}
          value={notesText}
          onChange={(e) => {
            setFileError(null);
            onChangeNotes(e.target.value, sourceFileName);
          }}
          placeholder="Paste your lecture notes, textbook chapter, or study guide here..."
          className="w-full p-4 bg-transparent text-base leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-y rounded-t-xl"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              onChange={handleFileChange}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
              id="study-file-upload"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isReadingFile || isGenerating}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isReadingFile ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Reading file...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Upload .pdf or .txt</span>
                </>
              )}
            </button>

            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              or drag and drop a file above
            </span>
          </div>

          {notesText.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFileError(null);
                setFileWarning(null);
                onChangeNotes('', null);
              }}
              disabled={isGenerating}
              aria-label="Clear notes"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-sm font-medium rounded-lg text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* File error or warning */}
      {fileError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2.5 p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 text-sm"
        >
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{fileError}</span>
        </div>
      )}

      {fileWarning && !fileError && (
        <div className="mt-3 flex items-start gap-2.5 p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-sm">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{fileWarning}</span>
        </div>
      )}

      {/* Primary Big Action CTA */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
        <button
          type="button"
          onClick={handlePrimaryClick}
          disabled={!canGenerate}
          className="w-full sm:w-auto sm:min-w-[260px] min-h-[52px] px-7 py-3.5 text-base font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-all"
        >
          {!isAIConnected ? (
            <>
              <Plug className="w-5 h-5" aria-hidden="true" />
              <span>Connect your AI first</span>
            </>
          ) : isGenerating ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              <span>Making your study pack...</span>
            </>
          ) : (
            <span>Make my study pack</span>
          )}
        </button>

        {isAIConnected && notesText.trim().length > 0 && notesText.trim().length < 30 && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add a few more sentences so your AI brain has enough material to work with.
          </p>
        )}
      </div>
    </section>
  );
}
