import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatDateTime, formatDuration, formatRelativeTime } from '../logic/format';
import {
  generateId,
  getDueCardsForDeck,
  getNextUpcomingReviewAt,
  reviewCard,
} from '../logic/leitner';
import type {
  AppSettings,
  Deck,
  Flashcard,
  SessionSummary,
  StudyMode,
  StudySession,
} from '../types/models';

const CARD_TIME_LIMIT_MS = 15_000;
const WARNING_THRESHOLD_MS = 5_000;

interface AnswerHistoryEntry {
  cardBefore: Flashcard;
  cardAfter: Flashcard;
  sessionBefore: StudySession;
  sessionAfter: StudySession;
}

interface StudyPageProps {
  decks: Deck[];
  cards: Flashcard[];
  activeSession: StudySession | null;
  settings: AppSettings;
  now: number;
  onStartSession: (session: StudySession) => void;
  onRecordAnswer: (updatedCard: Flashcard, nextSession: StudySession | null) => void;
  onEndSession: () => void;
}

export function StudyPage({
  decks,
  cards,
  activeSession,
  settings,
  now,
  onStartSession,
  onRecordAnswer,
  onEndSession,
}: StudyPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedDeckId = searchParams.get('deckId');

  const [chosenDeckId, setChosenDeckId] = useState<string>(
    () => requestedDeckId ?? decks[0]?.id ?? ''
  );
  const [chosenMode, setChosenMode] = useState<StudyMode>(settings.defaultStudyMode);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [undoStack, setUndoStack] = useState<AnswerHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<AnswerHistoryEntry[]>([]);

  const [timerState, setTimerState] = useState<{
    stepKey: string;
    remainingMs: number;
  }>({ stepKey: '', remainingMs: CARD_TIME_LIMIT_MS });

  const answeredStepRef = useRef<string | null>(null);

  const effectiveSelectedDeckId = useMemo(() => {
    if (requestedDeckId && decks.some((d) => d.id === requestedDeckId)) {
      return requestedDeckId;
    }
    if (decks.some((d) => d.id === chosenDeckId)) {
      return chosenDeckId;
    }
    return decks[0]?.id ?? '';
  }, [requestedDeckId, chosenDeckId, decks]);

  const deckNameMap = useMemo(
    () => new Map(decks.map((d) => [d.id, d.name])),
    [decks]
  );

  const buildSummary = useCallback(
    (session: StudySession, endedEarly: boolean): SessionSummary => {
      const reviewedCount = session.correctCount + session.wrongCount;
      return {
        deckId: session.deckId,
        deckName: deckNameMap.get(session.deckId) ?? 'مجموعه حذف‌شده',
        mode: session.mode,
        totalCards: session.cardIds.length,
        reviewedCount,
        correctCount: session.correctCount,
        wrongCount: session.wrongCount,
        timedOutCount: session.timedOutCount,
        boxChangedCount: session.boxChangedCount,
        durationMs: Date.now() - session.startedAt,
        endedEarly,
      };
    },
    [deckNameMap]
  );

  const handleAnswer = useCallback(
    (isCorrect: boolean, timedOut: boolean) => {
      if (!activeSession) return;

      const stepKey = `${activeSession.id}:${activeSession.currentIndex}`;
      if (answeredStepRef.current === stepKey) {
        return;
      }
      answeredStepRef.current = stepKey;

      const currentCardId = activeSession.cardIds[activeSession.currentIndex];
      const currentCard = cards.find((c) => c.id === currentCardId);
      if (!currentCard) {
        setUndoStack([]);
        setRedoStack([]);
        onEndSession();
        return;
      }

      const result = reviewCard(currentCard, isCorrect, settings.testMode, Date.now());

      const nextCorrect = activeSession.correctCount + (isCorrect ? 1 : 0);
      const nextWrong = activeSession.wrongCount + (isCorrect ? 0 : 1);
      const nextTimedOut = activeSession.timedOutCount + (timedOut ? 1 : 0);
      const nextBoxChanged =
        activeSession.boxChangedCount + (result.boxChanged ? 1 : 0);

      const nextIndex = activeSession.currentIndex + 1;
      const isFinished = nextIndex >= activeSession.cardIds.length;

      if (isFinished) {
        const completedSession: StudySession = {
          ...activeSession,
          currentIndex: nextIndex,
          correctCount: nextCorrect,
          wrongCount: nextWrong,
          timedOutCount: nextTimedOut,
          boxChangedCount: nextBoxChanged,
        };
        setUndoStack([]);
        setRedoStack([]);
        onRecordAnswer(result.updatedCard, null);
        setIsAnswerRevealed(false);
        setSummary(buildSummary(completedSession, false));
      } else {
        const nextSession: StudySession = {
          ...activeSession,
          currentIndex: nextIndex,
          correctCount: nextCorrect,
          wrongCount: nextWrong,
          timedOutCount: nextTimedOut,
          boxChangedCount: nextBoxChanged,
        };

        if (activeSession.mode === 'normal') {
          setUndoStack((prev) => [
            ...prev,
            {
              cardBefore: currentCard,
              cardAfter: result.updatedCard,
              sessionBefore: activeSession,
              sessionAfter: nextSession,
            },
          ]);
          setRedoStack([]);
        }

        onRecordAnswer(result.updatedCard, nextSession);
        setIsAnswerRevealed(false);
      }
    },
    [activeSession, cards, settings.testMode, onRecordAnswer, onEndSession, buildSummary]
  );

  const handleUndo = () => {
    if (!activeSession || activeSession.mode !== 'normal' || undoStack.length === 0) {
      return;
    }
    const lastEntry = undoStack[undoStack.length - 1];
    if (!cards.some((c) => c.id === lastEntry.cardBefore.id)) {
      setUndoStack([]);
      setRedoStack([]);
      return;
    }

    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, lastEntry]);
    answeredStepRef.current = null;
    setIsAnswerRevealed(false);
    onRecordAnswer(lastEntry.cardBefore, lastEntry.sessionBefore);
  };

  const handleRedo = () => {
    if (!activeSession || activeSession.mode !== 'normal' || redoStack.length === 0) {
      return;
    }
    const nextEntry = redoStack[redoStack.length - 1];
    if (!cards.some((c) => c.id === nextEntry.cardAfter.id)) {
      setUndoStack([]);
      setRedoStack([]);
      return;
    }

    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, nextEntry]);
    answeredStepRef.current = null;
    setIsAnswerRevealed(false);
    onRecordAnswer(nextEntry.cardAfter, nextEntry.sessionAfter);
  };

  const timeoutHandlerRef = useRef<() => void>(() => {});
  useEffect(() => {
    timeoutHandlerRef.current = () => handleAnswer(false, true);
  }, [handleAnswer]);

  const activeSessionId = activeSession?.id ?? null;
  const activeSessionIndex = activeSession?.currentIndex ?? 0;
  const activeSessionMode = activeSession?.mode ?? null;

  useEffect(() => {
    if (!activeSessionId || activeSessionMode !== 'timed') {
      return;
    }

    const stepKey = `${activeSessionId}:${activeSessionIndex}`;
    const deadline = Date.now() + CARD_TIME_LIMIT_MS;

    const tick = () => {
      const remainingMs = Math.max(0, deadline - Date.now());
      setTimerState({ stepKey, remainingMs });
      if (remainingMs === 0) {
        timeoutHandlerRef.current();
      }
    };

    const intervalId = window.setInterval(tick, 100);
    document.addEventListener('visibilitychange', tick);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [activeSessionId, activeSessionIndex, activeSessionMode]);

  if (summary) {
    const successRate =
      summary.reviewedCount === 0
        ? 0
        : Math.round((summary.correctCount / summary.reviewedCount) * 100);

    return (
      <div className="study-container stack">
        <div className="page-header">
          <h1 className="page-title">نتیجه جلسه مطالعه</h1>
          {summary.endedEarly && (
            <span className="badge badge-warn">پایان زودهنگام</span>
          )}
        </div>

        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>مجموعه: {summary.deckName}</strong>
            <span className="badge">
              {summary.mode === 'timed' ? 'حالت زمان‌دار' : 'حالت عادی'}
            </span>
          </div>

          <div className="stats-grid">
            <div className="stat-item">
              <div className="muted">پاسخ‌های درست</div>
              <div className="stat-value" style={{ color: 'var(--color-success)' }}>
                {summary.correctCount}
              </div>
            </div>
            <div className="stat-item">
              <div className="muted">پاسخ‌های غلط</div>
              <div className="stat-value" style={{ color: 'var(--color-danger)' }}>
                {summary.wrongCount}
              </div>
            </div>
            <div className="stat-item">
              <div className="muted">درصد موفقیت</div>
              <div className="stat-value">{successRate}٪</div>
            </div>
            <div className="stat-item">
              <div className="muted">مدت جلسه</div>
              <div className="stat-value" style={{ fontSize: 'var(--text-base)' }}>
                {formatDuration(summary.durationMs)}
              </div>
            </div>
            <div className="stat-item">
              <div className="muted">تغییر جعبه کارت‌ها</div>
              <div className="stat-value">{summary.boxChangedCount}</div>
            </div>
            {summary.mode === 'timed' && (
              <div className="stat-item">
                <div className="muted">پایان زمان (تایم‌اوت)</div>
                <div className="stat-value" style={{ color: 'var(--color-warning)' }}>
                  {summary.timedOutCount}
                </div>
              </div>
            )}
          </div>

          <div className="muted">
            تعداد کارت‌های بررسی‌شده: {summary.reviewedCount} از {summary.totalCards}
          </div>

          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setSummary(null)}
            >
              بازگشت به انتخاب جلسه
            </button>
            <Link to="/" className="btn">
              صفحه مجموعه‌ها
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (activeSession) {
    const currentCardId = activeSession.cardIds[activeSession.currentIndex];
    const currentCard = cards.find((c) => c.id === currentCardId);
    const activeDeckName = deckNameMap.get(activeSession.deckId) ?? 'مجموعه';
    const currentStepKey = `${activeSession.id}:${activeSession.currentIndex}`;

    const remainingMs =
      timerState.stepKey === currentStepKey
        ? timerState.remainingMs
        : CARD_TIME_LIMIT_MS;
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    const timerPercent = Math.max(
      0,
      Math.min(100, (remainingMs / CARD_TIME_LIMIT_MS) * 100)
    );
    const isWarning = remainingMs <= WARNING_THRESHOLD_MS;

    const handleFinishEarly = () => {
      const earlySummary = buildSummary(activeSession, true);
      setUndoStack([]);
      setRedoStack([]);
      onEndSession();
      setIsAnswerRevealed(false);
      setSummary(earlySummary);
    };

    if (!currentCard) {
      return (
        <div className="study-container empty-state stack">
          <div>کارت فعلی جلسه در دسترس نیست.</div>
          <div>
            <button type="button" className="btn btn-primary" onClick={handleFinishEarly}>
              مشاهده نتیجه جلسه
            </button>
          </div>
        </div>
      );
    }

    const canUndo = activeSession.mode === 'normal' && undoStack.length > 0;
    const canRedo = activeSession.mode === 'normal' && redoStack.length > 0;

    return (
      <div className="study-container stack">
        {requestedDeckId && requestedDeckId !== activeSession.deckId && (
          <div className="alert alert-warning">
            <span>
              در هر زمان فقط یک جلسه نیمه‌تمام مجاز است. ابتدا جلسه مجموعه «{activeDeckName}» را تمام یا متوقف کنید.
            </span>
          </div>
        )}

        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title" style={{ fontSize: 'var(--text-xl)' }}>
              مطالعه: {activeDeckName}
            </h1>
            <div className="row">
              <span className="badge">
                کارت {activeSession.currentIndex + 1} از {activeSession.cardIds.length}
              </span>
              <span className="badge badge-ok">درست: {activeSession.correctCount}</span>
              <span className="badge" style={{ color: 'var(--color-danger)' }}>
                غلط: {activeSession.wrongCount}
              </span>
            </div>
          </div>

          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={!canUndo}
              onClick={handleUndo}
              title={
                activeSession.mode === 'timed'
                  ? 'در حالت زمان‌دار غیرفعال است'
                  : 'بازگردانی آخرین پاسخ'
              }
            >
              بازگردانی (Undo)
            </button>
            <button
              type="button"
              className="btn"
              disabled={!canRedo}
              onClick={handleRedo}
              title={
                activeSession.mode === 'timed'
                  ? 'در حالت زمان‌دار غیرفعال است'
                  : 'اعمال دوباره پاسخ'
              }
            >
              اعمال دوباره (Redo)
            </button>
            <button type="button" className="btn" onClick={handleFinishEarly}>
              پایان زودهنگام
            </button>
          </div>
        </div>

        {activeSession.mode === 'timed' && (
          <div className={`panel timer-box ${isWarning ? 'timer-warning' : ''}`}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">زمان باقی‌مانده برای این کارت:</span>
              <span className="timer-text">{remainingSeconds} ثانیه</span>
            </div>
            <div className="timer-track">
              <div
                className="timer-fill"
                style={{ width: `${timerPercent}%` }}
              />
            </div>
          </div>
        )}

        <article className={`study-card ${isAnswerRevealed ? 'revealed' : ''}`}>
          <div className="stack">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="badge">جعبه {currentCard.box}</span>
              {currentCard.kind === 'cloze' && (
                <span className="badge badge-warn">جای‌خالی</span>
              )}
            </div>

            <div>
              <div className="muted">سوال:</div>
              <p style={{ fontSize: 'var(--text-lg)', margin: 'var(--space-2) 0 0' }}>
                {currentCard.question}
              </p>
            </div>

            {isAnswerRevealed && (
              <div className="study-answer-box">
                <div className="muted">پاسخ:</div>
                <p
                  style={{
                    fontSize: 'var(--text-lg)',
                    fontWeight: 600,
                    margin: 'var(--space-2) 0 0',
                  }}
                >
                  {currentCard.answer}
                </p>
              </div>
            )}
          </div>

          <div>
            {!isAnswerRevealed ? (
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => setIsAnswerRevealed(true)}
              >
                نمایش پاسخ
              </button>
            ) : (
              <div className="row" style={{ justifyContent: 'stretch' }}>
                <button
                  type="button"
                  className="btn btn-success"
                  style={{ flex: 1 }}
                  onClick={() => handleAnswer(true, false)}
                >
                  بلد بودم
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ flex: 1 }}
                  onClick={() => handleAnswer(false, false)}
                >
                  بلد نبودم
                </button>
              </div>
            )}
          </div>
        </article>
      </div>
    );
  }

  if (decks.length === 0) {
    return (
      <div className="study-container empty-state stack">
        <div>ابتدا یک مجموعه بسازید و به آن فلش‌کارت اضافه کنید.</div>
        <div>
          <Link to="/" className="btn btn-primary">
            رفتن به مجموعه‌ها
          </Link>
        </div>
      </div>
    );
  }

  const dueCards = getDueCardsForDeck(cards, effectiveSelectedDeckId, now);
  const deckTotalCards = cards.filter((c) => c.deckId === effectiveSelectedDeckId).length;
  const nextUpcomingReview = getNextUpcomingReviewAt(
    cards,
    effectiveSelectedDeckId,
    now
  );

  const handleStart = () => {
    const freshDueCards = getDueCardsForDeck(
      cards,
      effectiveSelectedDeckId,
      Date.now()
    );
    if (freshDueCards.length === 0) return;

    const newSession: StudySession = {
      id: generateId(),
      deckId: effectiveSelectedDeckId,
      mode: chosenMode,
      cardIds: freshDueCards.map((c) => c.id),
      currentIndex: 0,
      startedAt: Date.now(),
      correctCount: 0,
      wrongCount: 0,
      timedOutCount: 0,
      boxChangedCount: 0,
    };

    answeredStepRef.current = null;
    setUndoStack([]);
    setRedoStack([]);
    setIsAnswerRevealed(false);
    setSummary(null);
    onStartSession(newSession);
  };

  return (
    <div className="study-container stack">
      <div className="page-header">
        <h1 className="page-title">شروع جلسه مطالعه</h1>
      </div>

      <div className="panel stack">
        <div className="field">
          <label htmlFor="study-deck-select">انتخاب مجموعه</label>
          <select
            id="study-deck-select"
            className="select"
            value={effectiveSelectedDeckId}
            onChange={(e) => {
              const id = e.target.value;
              setChosenDeckId(id);
              if (searchParams.has('deckId')) {
                setSearchParams({ deckId: id });
              }
            }}
          >
            {decks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deck.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>حالت مطالعه</label>
          <div className="row">
            <button
              type="button"
              className={`btn ${chosenMode === 'normal' ? 'btn-primary' : ''}`}
              onClick={() => setChosenMode('normal')}
            >
              عادی
            </button>
            <button
              type="button"
              className={`btn ${chosenMode === 'timed' ? 'btn-primary' : ''}`}
              onClick={() => setChosenMode('timed')}
            >
              زمان‌دار (۱۵ ثانیه)
            </button>
          </div>
        </div>

        {dueCards.length > 0 ? (
          <div className="alert alert-success">
            <span>
              تعداد <strong>{dueCards.length}</strong> کارت آماده مرور است (به ترتیب قدیمی‌ترین زمان سررسید نمایش داده می‌شوند).
            </span>
          </div>
        ) : deckTotalCards === 0 ? (
          <div className="alert alert-warning">
            <span>این مجموعه هنوز هیچ کارتی ندارد. ابتدا کارت اضافه کنید.</span>
            <Link to={`/decks/${effectiveSelectedDeckId}`} className="btn">
              افزودن کارت
            </Link>
          </div>
        ) : (
          <div className="alert alert-warning">
            <span>
              در حال حاضر کارت سررسیدشده‌ای برای مرور وجود ندارد.
              {nextUpcomingReview !== null && (
                <>
                  {' '}
                  نزدیک‌ترین مرور بعدی:{' '}
                  <strong>
                    {formatRelativeTime(nextUpcomingReview, now)} ({formatDateTime(nextUpcomingReview)})
                  </strong>
                </>
              )}
            </span>
          </div>
        )}

        <div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={dueCards.length === 0}
            onClick={handleStart}
          >
            شروع جلسه مطالعه
          </button>
        </div>
      </div>
    </div>
  );
}