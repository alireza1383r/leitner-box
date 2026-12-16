import type {
  AppData,
  AppSettings,
  BoxNumber,
  Deck,
  ExportPayload,
  Flashcard,
  StudyMode,
  StudySession,
} from '../types/models';

export const STORAGE_KEY = 'leitner_box_app_data_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  testMode: false,
  defaultStudyMode: 'normal',
};

export function createEmptyAppData(): AppData {
  return {
    version: 1,
    decks: [],
    cards: [],
    activeSession: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function isBoxNumber(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function isStudyMode(value: unknown): value is StudyMode {
  return value === 'normal' || value === 'timed';
}

export function isDeck(value: unknown): value is Deck {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isFiniteNumber(value.createdAt)
  );
}

export function isFlashcard(value: unknown): value is Flashcard {
  if (!isRecord(value)) return false;

  const hasBaseFields =
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.deckId) &&
    isNonEmptyString(value.question) &&
    isNonEmptyString(value.answer) &&
    isBoxNumber(value.box) &&
    isFiniteNumber(value.nextReviewAt) &&
    isFiniteNumber(value.createdAt);

  if (!hasBaseFields) return false;

  if (value.kind === 'basic') {
    return true;
  }

  if (value.kind === 'cloze') {
    return (
      isNonEmptyString(value.clozeGroupId) &&
      isNonEmptyString(value.clozeSource) &&
      isNonNegativeInt(value.clozeIndex) &&
      isNonEmptyString(value.clozeBlankText)
    );
  }

  return false;
}

function isValidStudySession(
  value: unknown,
  validDeckIds: Set<string>,
  cardDeckMap: Map<string, string>
): value is StudySession {
  if (!isRecord(value)) return false;

  if (
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.deckId) ||
    !validDeckIds.has(value.deckId) ||
    !isStudyMode(value.mode) ||
    !Array.isArray(value.cardIds) ||
    value.cardIds.length === 0 ||
    !isNonNegativeInt(value.currentIndex) ||
    value.currentIndex >= value.cardIds.length ||
    !isFiniteNumber(value.startedAt) ||
    !isNonNegativeInt(value.correctCount) ||
    !isNonNegativeInt(value.wrongCount) ||
    !isNonNegativeInt(value.timedOutCount) ||
    !isNonNegativeInt(value.boxChangedCount)
  ) {
    return false;
  }

  const sessionDeckId = value.deckId;
  return value.cardIds.every(
    (cardId) => typeof cardId === 'string' && cardDeckMap.get(cardId) === sessionDeckId
  );
}

function parseSettings(value: unknown): { settings: AppSettings; repaired: boolean } {
  if (!isRecord(value)) {
    return { settings: { ...DEFAULT_SETTINGS }, repaired: true };
  }

  let repaired = false;
  const testMode = typeof value.testMode === 'boolean' ? value.testMode : ((repaired = true), false);
  const defaultStudyMode = isStudyMode(value.defaultStudyMode)
    ? value.defaultStudyMode
    : ((repaired = true), 'normal');

  return {
    settings: { testMode, defaultStudyMode },
    repaired,
  };
}

export interface LoadResult {
  data: AppData;
  warning: string | null;
}

export function loadAppData(): LoadResult {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return {
      data: createEmptyAppData(),
      warning: 'دسترسی به حافظه مرورگر (LocalStorage) ممکن نیست.',
    };
  }

  if (raw === null || raw.trim() === '') {
    return { data: createEmptyAppData(), warning: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      data: createEmptyAppData(),
      warning: 'داده‌های ذخیره‌شده در مرورگر نامعتبر (JSON خراب) بودند و وضعیت اولیه بارگذاری شد.',
    };
  }

  if (!isRecord(parsed)) {
    return {
      data: createEmptyAppData(),
      warning: 'ساختار داده‌های ذخیره‌شده نامعتبر بود و وضعیت اولیه بارگذاری شد.',
    };
  }

  let hadCorruptedItems = false;

  const decks: Deck[] = [];
  const deckIds = new Set<string>();
  const deckNames = new Set<string>();

  if (Array.isArray(parsed.decks)) {
    for (const item of parsed.decks) {
      if (!isDeck(item)) {
        hadCorruptedItems = true;
        continue;
      }
      const normalizedName = item.name.trim().toLowerCase();
      if (deckIds.has(item.id) || deckNames.has(normalizedName)) {
        hadCorruptedItems = true;
        continue;
      }
      deckIds.add(item.id);
      deckNames.add(normalizedName);
      decks.push({ ...item, name: item.name.trim() });
    }
  } else if (parsed.decks !== undefined) {
    hadCorruptedItems = true;
  }

  const cards: Flashcard[] = [];
  const cardDeckMap = new Map<string, string>();

  if (Array.isArray(parsed.cards)) {
    for (const item of parsed.cards) {
      if (!isFlashcard(item) || !deckIds.has(item.deckId) || cardDeckMap.has(item.id)) {
        hadCorruptedItems = true;
        continue;
      }
      cardDeckMap.set(item.id, item.deckId);
      cards.push(item);
    }
  } else if (parsed.cards !== undefined) {
    hadCorruptedItems = true;
  }

  let activeSession: StudySession | null = null;
  if (parsed.activeSession !== null && parsed.activeSession !== undefined) {
    if (isValidStudySession(parsed.activeSession, deckIds, cardDeckMap)) {
      activeSession = parsed.activeSession;
    } else {
      hadCorruptedItems = true;
    }
  }

  const { settings, repaired } = parseSettings(parsed.settings);
  if (repaired && parsed.settings !== undefined) {
    hadCorruptedItems = true;
  }

  return {
    data: {
      version: 1,
      decks,
      cards,
      activeSession,
      settings,
    },
    warning: hadCorruptedItems
      ? 'بخشی از داده‌های ذخیره‌شده نامعتبر بود و به‌صورت خودکار نادیده گرفته شد.'
      : null,
  };
}

export function saveAppData(data: AppData): { ok: boolean; error: string | null } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'ذخیره‌سازی اطلاعات در LocalStorage با خطا مواجه شد.',
    };
  }
}

export function createExportJson(decks: Deck[], cards: Flashcard[]): string {
  const payload: ExportPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    decks,
    cards,
  };
  return JSON.stringify(payload, null, 2);
}

export type ImportValidationResult =
  | { ok: true; data: { decks: Deck[]; cards: Flashcard[] } }
  | { ok: false; error: string };

export function validateImportJson(rawJson: string): ImportValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'فایل انتخاب‌شده قالب JSON معتبر ندارد.' };
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.decks) || !Array.isArray(parsed.cards)) {
    return { ok: false, error: 'ساختار فایل معتبر نیست؛ فهرست مجموعه‌ها و کارت‌ها یافت نشد.' };
  }

  const decks: Deck[] = [];
  const deckIds = new Set<string>();
  const deckNames = new Set<string>();

  for (const item of parsed.decks) {
    if (!isDeck(item)) {
      return { ok: false, error: 'یکی از مجموعه‌ها ساختار یا نام معتبر ندارد.' };
    }
    const normalizedName = item.name.trim().toLowerCase();
    if (deckIds.has(item.id) || deckNames.has(normalizedName)) {
      return { ok: false, error: 'در فایل ورودی مجموعه با شناسه یا نام تکراری وجود دارد.' };
    }
    deckIds.add(item.id);
    deckNames.add(normalizedName);
    decks.push({ ...item, name: item.name.trim() });
  }

  const cards: Flashcard[] = [];
  const cardIds = new Set<string>();

  for (const item of parsed.cards) {
    if (!isFlashcard(item)) {
      return { ok: false, error: 'یکی از کارت‌ها فیلد نامعتبر دارد (مانند نبود شماره جعبه معتبر ۱ تا ۵).' };
    }
    if (!deckIds.has(item.deckId)) {
      return { ok: false, error: 'کارت موجود در فایل به مجموعه‌ای نامعتبر اشاره می‌کند.' };
    }
    if (cardIds.has(item.id)) {
      return { ok: false, error: 'در فایل ورودی کارت با شناسه تکراری وجود دارد.' };
    }
    cardIds.add(item.id);
    cards.push(item);
  }

  return { ok: true, data: { decks, cards } };
}