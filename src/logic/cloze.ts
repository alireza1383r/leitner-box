import type { ClozeFlashcard } from '../types/models';
import { generateId } from './leitner';

export interface ParsedClozeItem {
  index: number;
  blankText: string;
  question: string;
  answer: string;
}

export type ClozeParseResult =
  | { ok: true; source: string; items: ParsedClozeItem[] }
  | { ok: false; error: string };

interface RawBlankSpan {
  start: number;
  end: number;
  text: string;
}

export function parseClozeText(rawSource: string): ClozeParseResult {
  const source = rawSource.trim();
  if (source.length === 0) {
    return { ok: false, error: 'متن کارت جای‌خالی نمی‌تواند خالی باشد.' };
  }

  const spans: RawBlankSpan[] = [];
  let inBlank = false;
  let blankStart = -1;
  let contentStart = -1;

  for (let i = 0; i < source.length; i += 1) {
    const pair = source.slice(i, i + 2);

    if (pair === '[[') {
      if (inBlank) {
        return {
          ok: false,
          error: 'ساختار جای‌خالی نامعتبر است؛ جای‌خالی تودرتو یا بسته‌نشده وجود دارد.',
        };
      }
      inBlank = true;
      blankStart = i;
      contentStart = i + 2;
      i += 1;
      continue;
    }

    if (pair === ']]') {
      if (!inBlank) {
        return {
          ok: false,
          error: 'ساختار جای‌خالی نامعتبر است؛ علامت ]] بدون [[ متناظر وجود دارد.',
        };
      }
      const text = source.slice(contentStart, i).trim();
      if (text.length === 0) {
        return {
          ok: false,
          error: 'عبارت داخل [[ ]] نمی‌تواند خالی باشد.',
        };
      }
      spans.push({ start: blankStart, end: i + 2, text });
      inBlank = false;
      blankStart = -1;
      contentStart = -1;
      i += 1;
    }
  }

  if (inBlank) {
    return {
      ok: false,
      error: 'جای‌خالی بسته‌نشده وجود دارد؛ هر [[ باید با ]] بسته شود.',
    };
  }

  if (spans.length === 0) {
    return {
      ok: false,
      error: 'متن باید حداقل یک جای‌خالی با قالب [[عبارت]] داشته باشد.',
    };
  }

  const items: ParsedClozeItem[] = spans.map((targetSpan, targetIndex) => {
    let question = '';
    let cursor = 0;

    spans.forEach((span, spanIndex) => {
      question += source.slice(cursor, span.start);
      question += spanIndex === targetIndex ? '[...]' : span.text;
      cursor = span.end;
    });

    question += source.slice(cursor);

    return {
      index: targetIndex,
      blankText: targetSpan.text,
      question,
      answer: targetSpan.text,
    };
  });

  return { ok: true, source, items };
}

export type ClozeCreateResult =
  | { ok: true; cards: ClozeFlashcard[] }
  | { ok: false; error: string };

export function createClozeCards(
  deckId: string,
  rawSource: string,
  now: number = Date.now()
): ClozeCreateResult {
  const parsed = parseClozeText(rawSource);
  if (!parsed.ok) {
    return parsed;
  }

  const clozeGroupId = generateId();
  const cards: ClozeFlashcard[] = parsed.items.map((item) => ({
    id: generateId(),
    kind: 'cloze',
    deckId,
    clozeGroupId,
    clozeSource: parsed.source,
    clozeIndex: item.index,
    clozeBlankText: item.blankText,
    question: item.question,
    answer: item.answer,
    box: 1,
    nextReviewAt: now,
    createdAt: now,
  }));

  return { ok: true, cards };
}

export function syncClozeCards(
  deckId: string,
  clozeGroupId: string,
  existingGroupCards: readonly ClozeFlashcard[],
  rawNewSource: string,
  now: number = Date.now()
): ClozeCreateResult {
  const parsed = parseClozeText(rawNewSource);
  if (!parsed.ok) {
    return parsed;
  }

  // گروه‌بندی کارت‌های فعلی بر اساس متن جای‌خالی (FIFO برای پشتیبانی از جای‌خالی‌های هم‌متن)
  const sortedExisting = [...existingGroupCards].sort(
    (a, b) => a.clozeIndex - b.clozeIndex
  );
  const pools = new Map<string, ClozeFlashcard[]>();

  for (const card of sortedExisting) {
    const key = card.clozeBlankText.trim().toLowerCase();
    const list = pools.get(key);
    if (list) {
      list.push(card);
    } else {
      pools.set(key, [card]);
    }
  }

  const syncedCards: ClozeFlashcard[] = parsed.items.map((item) => {
    const key = item.blankText.trim().toLowerCase();
    const pool = pools.get(key);
    const matched = pool?.shift();

    if (matched) {
      return {
        ...matched,
        clozeSource: parsed.source,
        clozeIndex: item.index,
        clozeBlankText: item.blankText,
        question: item.question,
        answer: item.answer,
      };
    }

    return {
      id: generateId(),
      kind: 'cloze',
      deckId,
      clozeGroupId,
      clozeSource: parsed.source,
      clozeIndex: item.index,
      clozeBlankText: item.blankText,
      question: item.question,
      answer: item.answer,
      box: 1,
      nextReviewAt: now,
      createdAt: now,
    };
  });

  return { ok: true, cards: syncedCards };
}