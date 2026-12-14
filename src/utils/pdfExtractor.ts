import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB browser safety limit
const MAX_PDF_PAGES = 250;

export interface FileExtractionResult {
  text: string;
  fileName: string;
  warning?: string;
}

export async function extractStudyFile(file: File): Promise<FileExtractionResult> {
  if (file.size === 0) {
    throw new Error('That file is empty. Please pick a file that has text in it.');
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      `That file is too large (${Math.round(file.size / (1024 * 1024))} MB). Please keep files under 25 MB, or paste the most important sections.`
    );
  }

  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || file.type === 'text/plain') {
    const raw = await file.text();
    const cleaned = raw.trim();
    if (!cleaned) {
      throw new Error('That text file is empty. Try pasting your notes directly.');
    }
    if (cleaned.length > 360000) {
      return {
        text: cleaned,
        fileName: file.name,
        warning:
          'This is a very long file. Study Buddy will automatically split it into sections and focus on the main material.',
      };
    }
    return { text: cleaned, fileName: file.name };
  }

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    } catch {
      throw new Error(
        'Could not open that PDF. Make sure it is not password-protected or corrupted.'
      );
    }

    const totalPages = pdf.numPages;
    const pagesToRead = Math.min(totalPages, MAX_PDF_PAGES);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      const pageLine = strings.join(' ').replace(/\s+/g, ' ').trim();
      if (pageLine) {
        pageTexts.push(pageLine);
      }
    }

    const fullText = pageTexts.join('\n\n').trim();
    if (fullText.length < 40) {
      throw new Error(
        'This PDF looks like scanned pages or images with no selectable text. Try pasting the text instead or using a text-based PDF.'
      );
    }

    let warning: string | undefined;
    if (totalPages > MAX_PDF_PAGES) {
      warning = `This PDF has ${totalPages} pages, so Study Buddy read the first ${MAX_PDF_PAGES} pages to keep things fast.`;
    } else if (fullText.length > 15000) {
      warning = `Read ${pagesToRead} pages from your PDF. Long notes will be broken into smart chunks automatically.`;
    }

    return {
      text: fullText,
      fileName: file.name,
      warning,
    };
  }

  throw new Error('Please upload a .pdf or .txt file.');
}
