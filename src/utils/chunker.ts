export const MAX_SINGLE_CHUNK_CHARS = 12000;
export const MAX_TOTAL_NOTES_CHARS = 360000;

export interface ChunkResult {
  chunks: string[];
  wasTruncated: boolean;
  originalLength: number;
  wordCount: number;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function chunkStudyText(
  rawText: string,
  maxChunkChars: number = MAX_SINGLE_CHUNK_CHARS,
  maxTotalChars: number = MAX_TOTAL_NOTES_CHARS
): ChunkResult {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const originalLength = normalized.length;
  const wordCount = countWords(normalized);

  if (!normalized) {
    return { chunks: [], wasTruncated: false, originalLength: 0, wordCount: 0 };
  }

  let working = normalized;
  let wasTruncated = false;

  if (working.length > maxTotalChars) {
    working = working.slice(0, maxTotalChars);
    wasTruncated = true;
  }

  if (working.length <= maxChunkChars) {
    return {
      chunks: [working],
      wasTruncated,
      originalLength,
      wordCount,
    };
  }

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < working.length) {
    const remaining = working.length - cursor;
    if (remaining <= maxChunkChars) {
      chunks.push(working.slice(cursor).trim());
      break;
    }

    const windowEnd = cursor + maxChunkChars;
    const minSplit = cursor + Math.floor(maxChunkChars * 0.55);

    // Prefer splitting at paragraph boundary, then newline, then sentence end, then space
    let splitAt = working.lastIndexOf('\n\n', windowEnd);
    if (splitAt < minSplit) {
      splitAt = working.lastIndexOf('\n', windowEnd);
    }
    if (splitAt < minSplit) {
      const sentenceEnd = Math.max(
        working.lastIndexOf('. ', windowEnd),
        working.lastIndexOf('? ', windowEnd),
        working.lastIndexOf('! ', windowEnd)
      );
      if (sentenceEnd >= minSplit) {
        splitAt = sentenceEnd + 1;
      }
    }
    if (splitAt < minSplit) {
      splitAt = working.lastIndexOf(' ', windowEnd);
    }
    if (splitAt <= cursor) {
      splitAt = windowEnd;
    }

    const chunk = working.slice(cursor, splitAt).trim();
    if (chunk) {
      chunks.push(chunk);
    }
    cursor = splitAt;
    while (cursor < working.length && /\s/.test(working[cursor])) {
      cursor++;
    }
  }

  return {
    chunks,
    wasTruncated,
    originalLength,
    wordCount,
  };
}
