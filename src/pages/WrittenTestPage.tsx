import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { evaluateWrittenAnswer } from '../logic/writtenTest';
import type { Deck, Flashcard } from '../types/models';

interface WrittenMistake {
  cardId: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
}

interface ActiveWrittenTest {
  deckId: string;
  deckName: string;
  cards: Flashcard[];
  currentIndex: number;
  correctCount: number;
  mistakes: WrittenMistake[];
}

interface WrittenTestSummary {
  deckName: string;
  totalQuestions: number;
  correctCount: number;
  mistakes: WrittenMistake[];
}

interface WrittenTestPageProps {
  decks: Deck[];
  cards: Flashcard[];
}

export function WrittenTestPage({ decks, cards }: WrittenTestPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedDeckId = searchParams.get('deckId');

  const [chosenDeckId, setChosenDeckId] = useState<string>(
    () => requestedDeckId ?? decks[0]?.id ?? ''
  );

  const [activeTest, setActiveTest] = useState<ActiveWrittenTest | null>(null);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    submittedAnswer: string;
  } | null>(null);
  const [summary, setSummary] = useState<WrittenTestSummary | null>(null);

  const effectiveDeckId = useMemo(() => {
    if (requestedDeckId && decks.some((d) => d.id === requestedDeckId)) {
      return requestedDeckId;
    }
    if (decks.some((d) => d.id === chosenDeckId)) {
      return chosenDeckId;
    }
    return decks[0]?.id ?? '';
  }, [requestedDeckId, chosenDeckId, decks]);

  if (summary) {
    const wrongCount = summary.mistakes.length;
    const successRate =
      summary.totalQuestions === 0
        ? 0
        : Math.round((summary.correctCount / summary.totalQuestions) * 100);

    return (
      <div className="study-container stack">
        <div className="page-header">
          <h1 className="page-title">نتیجه آزمون نوشتاری</h1>
          <span className="badge">مجموعه: {summary.deckName}</span>
        </div>

        <section className="panel stack">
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
                {wrongCount}
              </div>
            </div>
            <div className="stat-item">
              <div className="muted">درصد موفقیت</div>
              <div className="stat-value">{successRate}٪</div>
            </div>
          </div>

          {summary.mistakes.length === 0 ? (
            <div className="alert alert-success">
              عالی! به همه سوال‌های این آزمون پاسخ درست دادید.
            </div>
          ) : (
            <div className="stack">
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
                مرور اشتباه‌ها ({summary.mistakes.length} مورد)
              </h2>
              {summary.mistakes.map((item, idx) => (
                <article
                  key={`${item.cardId}-${idx}`}
                  className="panel stack"
                  style={{ background: 'var(--color-surface-muted)' }}
                >
                  <div>
                    <strong>سوال: </strong>
                    {item.question}
                  </div>
                  <div style={{ color: 'var(--color-danger)' }}>
                    <strong>پاسخ شما: </strong>
                    {item.userAnswer.trim().length > 0 ? item.userAnswer : '(بدون پاسخ)'}
                  </div>
                  <div style={{ color: 'var(--color-success)' }}>
                    <strong>جواب درست: </strong>
                    {item.correctAnswer}
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setSummary(null)}
            >
              آزمون جدید
            </button>
            <Link to="/" className="btn">
              بازگشت به مجموعه‌ها
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (activeTest) {
    const currentCard = activeTest.cards[activeTest.currentIndex];
    const isLastCard = activeTest.currentIndex + 1 >= activeTest.cards.length;

    const handleSubmitAnswer = (e: FormEvent) => {
      e.preventDefault();
      if (feedback) return;

      const isCorrect = evaluateWrittenAnswer(userInput, currentCard.answer);
      setFeedback({
        isCorrect,
        submittedAnswer: userInput,
      });
    };

    const handleNext = () => {
      if (!feedback) return;

      const nextCorrectCount = activeTest.correctCount + (feedback.isCorrect ? 1 : 0);
      const nextMistakes = feedback.isCorrect
        ? activeTest.mistakes
        : [
            ...activeTest.mistakes,
            {
              cardId: currentCard.id,
              question: currentCard.question,
              userAnswer: feedback.submittedAnswer,
              correctAnswer: currentCard.answer,
            },
          ];

      if (isLastCard) {
        setSummary({
          deckName: activeTest.deckName,
          totalQuestions: activeTest.cards.length,
          correctCount: nextCorrectCount,
          mistakes: nextMistakes,
        });
        setActiveTest(null);
        setUserInput('');
        setFeedback(null);
      } else {
        setActiveTest({
          ...activeTest,
          currentIndex: activeTest.currentIndex + 1,
          correctCount: nextCorrectCount,
          mistakes: nextMistakes,
        });
        setUserInput('');
        setFeedback(null);
      }
    };

    return (
      <div className="study-container stack">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title" style={{ fontSize: 'var(--text-xl)' }}>
              آزمون نوشتاری: {activeTest.deckName}
            </h1>
            <div className="row">
              <span className="badge">
                سوال {activeTest.currentIndex + 1} از {activeTest.cards.length}
              </span>
              <span className="badge badge-ok">درست: {activeTest.correctCount}</span>
              <span className="badge" style={{ color: 'var(--color-danger)' }}>
                غلط: {activeTest.mistakes.length}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn"
            onClick={() => {
              setActiveTest(null);
              setUserInput('');
              setFeedback(null);
            }}
          >
            انصراف از آزمون
          </button>
        </div>

        <article className="study-card">
          <div className="stack">
            <div className="row">
              <span className="badge">تمرین مستقل (بدون تغییر جعبه)</span>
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

            {!feedback ? (
              <form className="stack" onSubmit={handleSubmitAnswer}>
                <div className="field">
                  <label htmlFor="written-answer-input">پاسخ خود را بنویسید:</label>
                  <input
                    id="written-answer-input"
                    className="input"
                    type="text"
                    placeholder="پاسخ را تایپ کنید..."
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    autoFocus
                  />
                </div>
                <div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    بررسی پاسخ
                  </button>
                </div>
              </form>
            ) : (
              <div className="study-answer-box stack">
                <div
                  className={`alert ${
                    feedback.isCorrect ? 'alert-success' : 'alert-error'
                  }`}
                >
                  {feedback.isCorrect ? 'پاسخ شما درست بود!' : 'پاسخ شما نادرست بود.'}
                </div>

                <div>
                  <span className="muted">پاسخ ثبت‌شده شما: </span>
                  <strong>
                    {feedback.submittedAnswer.trim().length > 0
                      ? feedback.submittedAnswer.trim()
                      : '(بدون پاسخ)'}
                  </strong>
                </div>

                <div>
                  <span className="muted">جواب درست: </span>
                  <strong style={{ color: 'var(--color-success)' }}>
                    {currentCard.answer}
                  </strong>
                </div>

                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    onClick={handleNext}
                    autoFocus
                  >
                    {isLastCard ? 'مشاهده نتیجه آزمون' : 'سوال بعدی'}
                  </button>
                </div>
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

  const selectedDeck = decks.find((d) => d.id === effectiveDeckId);
  const deckCards = cards.filter((c) => c.deckId === effectiveDeckId);

  const handleStartTest = () => {
    if (!selectedDeck || deckCards.length === 0) return;
    setSummary(null);
    setUserInput('');
    setFeedback(null);
    setActiveTest({
      deckId: selectedDeck.id,
      deckName: selectedDeck.name,
      cards: deckCards,
      currentIndex: 0,
      correctCount: 0,
      mistakes: [],
    });
  };

  return (
    <div className="study-container stack">
      <div className="page-header">
        <h1 className="page-title">آزمون نوشتاری</h1>
      </div>

      <div className="panel stack">
        <p className="muted" style={{ margin: 0 }}>
          این آزمون یک جلسه تمرینی مستقل است؛ پاسخ‌های شما بر اساس تطابق با جواب کارت (با نادیده گرفتن فاصله‌های ابتدا و انتها) بررسی می‌شوند و جعبه یا زمان مرور کارت‌ها تغییر نمی‌کند.
        </p>

        <div className="field">
          <label htmlFor="written-deck-select">انتخاب مجموعه</label>
          <select
            id="written-deck-select"
            className="select"
            value={effectiveDeckId}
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

        {deckCards.length === 0 ? (
          <div className="alert alert-warning">
            <span>این مجموعه هنوز هیچ کارتی ندارد.</span>
            <Link to={`/decks/${effectiveDeckId}`} className="btn">
              افزودن کارت
            </Link>
          </div>
        ) : (
          <div className="alert alert-success">
            <span>
              تعداد <strong>{deckCards.length}</strong> کارت برای این آزمون آماده است.
            </span>
          </div>
        )}

        <div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={deckCards.length === 0}
            onClick={handleStartTest}
          >
            شروع آزمون نوشتاری
          </button>
        </div>
      </div>
    </div>
  );
}