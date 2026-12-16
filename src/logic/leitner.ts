import type {
  BasicFlashcard,
  BoxNumber,
  Flashcard,
  ReviewFilter,
} from '../types/models';

export const LEITNER_INTERVALS: Record<BoxNumber, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
};

export const MS_PER_MINUTE = 60 * 1000;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getNextBox(currentBox: BoxNumber, isCorrect: boolean): BoxNumber {
  if (!isCorrect) {
    return 1;
  }
  if (currentBox === 5) {
    return 5;
  }
  return (currentBox + 1) as BoxNumber;
}

export function getReviewIntervalMs(box: BoxNumber, testMode: boolean): number {
  const unitMs = testMode ? MS_PER_MINUTE : MS_PER_DAY;
  return LEITNER_INTERVALS[box] * unitMs;
}

export interface ReviewResult {
  updatedCard: Flashcard;
  previousBox: BoxNumber;
  nextBox: BoxNumber;
  boxChanged: boolean;
}

export function reviewCard(
  card: Flashcard,
  isCorrect: boolean,
  testMode: boolean,
  now: number = Date.now()
): ReviewResult {
  const previousBox = card.box;
  const nextBox = getNextBox(previousBox, isCorrect);
  const nextReviewAt = now + getReviewIntervalMs(nextBox, testMode);

  return {
    updatedCard: {
      ...card,
      box: nextBox,
      nextReviewAt,
    },
    previousBox,
    nextBox,
    boxChanged: previousBox !== nextBox,
  };
}

export function createBasicCard(
  deckId: string,
  question: string,
  answer: string,
  now: number = Date.now()
): BasicFlashcard {
  return {
    id: generateId(),
    kind: 'basic',
    deckId,
    question: question.trim(),
    answer: answer.trim(),
    box: 1,
    nextReviewAt: now,
    createdAt: now,
  };
}

export function isCardDue(card: Flashcard, now: number = Date.now()): boolean {
  return card.nextReviewAt <= now;
}

export function getDueCardsForDeck(
  cards: readonly Flashcard[],
  deckId: string,
  now: number = Date.now()
): Flashcard[] {
  return cards
    .filter((card) => card.deckId === deckId && isCardDue(card, now))
    .sort((a, b) => {
      if (a.nextReviewAt !== b.nextReviewAt) {
        return a.nextReviewAt - b.nextReviewAt;
      }
      return a.createdAt - b.createdAt;
    });
}

export function getNextUpcomingReviewAt(
  cards: readonly Flashcard[],
  deckId: string,
  now: number = Date.now()
): number | null {
  let earliest: number | null = null;
  for (const card of cards) {
    if (card.deckId !== deckId || card.nextReviewAt <= now) {
      continue;
    }
    if (earliest === null || card.nextReviewAt < earliest) {
      earliest = card.nextReviewAt;
    }
  }
  return earliest;
}

export function filterAndSearchCards(
  cards: readonly Flashcard[],
  searchQuery: string,
  reviewFilter: ReviewFilter,
  now: number = Date.now()
): Flashcard[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return cards.filter((card) => {
    const due = isCardDue(card, now);
    if (reviewFilter === 'due' && !due) return false;
    if (reviewFilter === 'not_due' && due) return false;

    if (normalizedQuery === '') return true;

    const matchesQuestion = card.question.toLowerCase().includes(normalizedQuery);
    const matchesAnswer = card.answer.toLowerCase().includes(normalizedQuery);
    return matchesQuestion || matchesAnswer;
  });
}