export type BoxNumber = 1 | 2 | 3 | 4 | 5;

export type StudyMode = 'normal' | 'timed';

export type ReviewFilter = 'all' | 'due' | 'not_due';

export interface Deck {
  id: string;
  name: string;
  createdAt: number;
}

interface BaseFlashcard {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  box: BoxNumber;
  nextReviewAt: number;
  createdAt: number;
}

export interface BasicFlashcard extends BaseFlashcard {
  kind: 'basic';
}

export interface ClozeFlashcard extends BaseFlashcard {
  kind: 'cloze';
  clozeGroupId: string;
  clozeSource: string;
  clozeIndex: number;
  clozeBlankText: string;
}

export type Flashcard = BasicFlashcard | ClozeFlashcard;

export interface StudySession {
  id: string;
  deckId: string;
  mode: StudyMode;
  cardIds: string[];
  currentIndex: number;
  startedAt: number;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  boxChangedCount: number;
}

export interface SessionSummary {
  deckId: string;
  deckName: string;
  mode: StudyMode;
  totalCards: number;
  reviewedCount: number;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  boxChangedCount: number;
  durationMs: number;
  endedEarly: boolean;
}

export interface AppSettings {
  testMode: boolean;
  defaultStudyMode: StudyMode;
}

export interface AppData {
  version: 1;
  decks: Deck[];
  cards: Flashcard[];
  activeSession: StudySession | null;
  settings: AppSettings;
}

export interface ExportPayload {
  version: 1;
  exportedAt: string;
  decks: Deck[];
  cards: Flashcard[];
}