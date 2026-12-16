import { useCallback, useEffect, useState } from 'react';
import { createClozeCards, syncClozeCards } from '../logic/cloze';
import { createBasicCard, generateId } from '../logic/leitner';
import { loadAppData, saveAppData, validateImportJson } from '../logic/storage';
import type {
  AppData,
  AppSettings,
  ClozeFlashcard,
  Deck,
  Flashcard,
  StudySession,
} from '../types/models';

export interface ActionResult {
  ok: boolean;
  error?: string;
}

function sanitizeSessionAfterCardRemoval(
  session: StudySession | null,
  removedCardIds: Set<string>
): StudySession | null {
  if (!session) return null;

  const remainingCardIds: string[] = [];
  let removedBeforeCurrent = 0;

  session.cardIds.forEach((id, index) => {
    if (removedCardIds.has(id)) {
      if (index < session.currentIndex) {
        removedBeforeCurrent += 1;
      }
    } else {
      remainingCardIds.push(id);
    }
  });

  if (remainingCardIds.length === 0) {
    return null;
  }

  const nextIndex = session.currentIndex - removedBeforeCurrent;
  if (nextIndex >= remainingCardIds.length) {
    return null;
  }

  return {
    ...session,
    cardIds: remainingCardIds,
    currentIndex: Math.max(0, nextIndex),
  };
}

export function useLeitnerData() {
  const [initialLoad] = useState(() => loadAppData());
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [storageWarning, setStorageWarning] = useState<string | null>(
    initialLoad.warning
  );
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  const persist = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = updater(prev);
      const saved = saveAppData(next);
      if (!saved.ok && saved.error) {
        setStorageWarning(saved.error);
      }
      return next;
    });
  }, []);

  const addDeck = useCallback(
    (rawName: string): ActionResult => {
      const name = rawName.trim();
      if (!name) {
        return { ok: false, error: 'نام مجموعه نمی‌تواند خالی باشد.' };
      }
      const exists = data.decks.some(
        (d) => d.name.trim().toLowerCase() === name.toLowerCase()
      );
      if (exists) {
        return { ok: false, error: 'مجموعه‌ای با این نام از قبل وجود دارد.' };
      }

      const newDeck: Deck = {
        id: generateId(),
        name,
        createdAt: Date.now(),
      };
      persist((prev) => ({ ...prev, decks: [...prev.decks, newDeck] }));
      return { ok: true };
    },
    [data.decks, persist]
  );

  const renameDeck = useCallback(
    (deckId: string, rawName: string): ActionResult => {
      const name = rawName.trim();
      if (!name) {
        return { ok: false, error: 'نام مجموعه نمی‌تواند خالی باشد.' };
      }
      const duplicate = data.decks.some(
        (d) => d.id !== deckId && d.name.trim().toLowerCase() === name.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: 'مجموعه دیگری با این نام وجود دارد.' };
      }

      persist((prev) => ({
        ...prev,
        decks: prev.decks.map((d) => (d.id === deckId ? { ...d, name } : d)),
      }));
      return { ok: true };
    },
    [data.decks, persist]
  );

  const deleteDeck = useCallback(
    (deckId: string) => {
      persist((prev) => ({
        ...prev,
        decks: prev.decks.filter((d) => d.id !== deckId),
        cards: prev.cards.filter((c) => c.deckId !== deckId),
        activeSession:
          prev.activeSession?.deckId === deckId ? null : prev.activeSession,
      }));
    },
    [persist]
  );

  const addBasicCard = useCallback(
    (deckId: string, question: string, answer: string): ActionResult => {
      if (!question.trim() || !answer.trim()) {
        return { ok: false, error: 'سوال و پاسخ کارت نمی‌توانند خالی باشند.' };
      }
      const card = createBasicCard(deckId, question, answer, Date.now());
      persist((prev) => ({ ...prev, cards: [...prev.cards, card] }));
      setNow(Date.now());
      return { ok: true };
    },
    [persist]
  );

  const updateBasicCard = useCallback(
    (cardId: string, question: string, answer: string): ActionResult => {
      if (!question.trim() || !answer.trim()) {
        return { ok: false, error: 'سوال و پاسخ کارت نمی‌توانند خالی باشند.' };
      }
      persist((prev) => ({
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === cardId && c.kind === 'basic'
            ? { ...c, question: question.trim(), answer: answer.trim() }
            : c
        ),
      }));
      return { ok: true };
    },
    [persist]
  );

  const addClozeGroup = useCallback(
    (deckId: string, rawSource: string): ActionResult => {
      const result = createClozeCards(deckId, rawSource, Date.now());
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      persist((prev) => ({ ...prev, cards: [...prev.cards, ...result.cards] }));
      setNow(Date.now());
      return { ok: true };
    },
    [persist]
  );

  const updateClozeGroup = useCallback(
    (deckId: string, clozeGroupId: string, rawNewSource: string): ActionResult => {
      const existingGroupCards = data.cards.filter(
        (c): c is ClozeFlashcard =>
          c.kind === 'cloze' && c.clozeGroupId === clozeGroupId
      );
      const result = syncClozeCards(
        deckId,
        clozeGroupId,
        existingGroupCards,
        rawNewSource,
        Date.now()
      );
      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      const nextIds = new Set(result.cards.map((c) => c.id));
      const removedIds = new Set(
        existingGroupCards.filter((c) => !nextIds.has(c.id)).map((c) => c.id)
      );

      persist((prev) => {
        const withoutGroup = prev.cards.filter(
          (c) => !(c.kind === 'cloze' && c.clozeGroupId === clozeGroupId)
        );
        return {
          ...prev,
          cards: [...withoutGroup, ...result.cards],
          activeSession: sanitizeSessionAfterCardRemoval(
            prev.activeSession,
            removedIds
          ),
        };
      });
      setNow(Date.now());
      return { ok: true };
    },
    [data.cards, persist]
  );

  const deleteCard = useCallback(
    (cardId: string) => {
      persist((prev) => ({
        ...prev,
        cards: prev.cards.filter((c) => c.id !== cardId),
        activeSession: sanitizeSessionAfterCardRemoval(
          prev.activeSession,
          new Set([cardId])
        ),
      }));
    },
    [persist]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      persist((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [persist]
  );

  const importJsonData = useCallback(
    (rawJson: string): ActionResult => {
      const validation = validateImportJson(rawJson);
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }
      persist((prev) => ({
        ...prev,
        decks: validation.data.decks,
        cards: validation.data.cards,
        activeSession: null,
      }));
      setNow(Date.now());
      return { ok: true };
    },
    [persist]
  );

  const setActiveSession = useCallback(
    (session: StudySession | null) => {
      persist((prev) => ({ ...prev, activeSession: session }));
    },
    [persist]
  );

  const applyCardAndSessionUpdate = useCallback(
    (updatedCard: Flashcard, nextSession: StudySession | null) => {
      persist((prev) => ({
        ...prev,
        cards: prev.cards.map((c) => (c.id === updatedCard.id ? updatedCard : c)),
        activeSession: nextSession,
      }));
      setNow(Date.now());
    },
    [persist]
  );

  return {
    data,
    now,
    storageWarning,
    dismissWarning: () => setStorageWarning(null),
    addDeck,
    renameDeck,
    deleteDeck,
    addBasicCard,
    updateBasicCard,
    addClozeGroup,
    updateClozeGroup,
    deleteCard,
    updateSettings,
    importJsonData,
    setActiveSession,
    applyCardAndSessionUpdate,
  };
}