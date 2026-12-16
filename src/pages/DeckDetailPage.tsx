import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import type { ActionResult } from '../hooks/useLeitnerData';
import { formatDateTime, formatRelativeTime } from '../logic/format';
import { isCardDue } from '../logic/leitner';
import type { Deck, Flashcard } from '../types/models';

interface DeckDetailPageProps {
  decks: Deck[];
  cards: Flashcard[];
  now: number;
  onAddBasicCard: (deckId: string, question: string, answer: string) => ActionResult;
  onUpdateBasicCard: (cardId: string, question: string, answer: string) => ActionResult;
  onAddClozeGroup: (deckId: string, rawSource: string) => ActionResult;
  onUpdateClozeGroup: (
    deckId: string,
    clozeGroupId: string,
    rawNewSource: string
  ) => ActionResult;
  onDeleteCard: (cardId: string) => void;
}

export function DeckDetailPage({
  decks,
  cards,
  now,
  onAddBasicCard,
  onUpdateBasicCard,
  onAddClozeGroup,
  onUpdateClozeGroup,
  onDeleteCard,
}: DeckDetailPageProps) {
  const { deckId } = useParams();
  const deck = decks.find((d) => d.id === deckId);

  const [cardMode, setCardMode] = useState<'basic' | 'cloze'>('basic');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [clozeSource, setClozeSource] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingBasicId, setEditingBasicId] = useState<string | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');

  const [editingClozeGroupId, setEditingClozeGroupId] = useState<string | null>(null);
  const [editClozeSource, setEditClozeSource] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [cardToDelete, setCardToDelete] = useState<Flashcard | null>(null);

  if (!deck) {
    return (
      <div className="empty-state stack">
        <div>مجموعه مورد نظر پیدا نشد.</div>
        <div>
          <Link to="/" className="btn btn-primary">
            بازگشت به مجموعه‌ها
          </Link>
        </div>
      </div>
    );
  }

  const deckCards = cards.filter((c) => c.deckId === deck.id);
  const dueCount = deckCards.filter((c) => isCardDue(c, now)).length;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const res =
      cardMode === 'basic'
        ? onAddBasicCard(deck.id, question, answer)
        : onAddClozeGroup(deck.id, clozeSource);

    if (!res.ok) {
      setFormError(res.error ?? 'خطا در ثبت کارت');
      return;
    }

    setQuestion('');
    setAnswer('');
    setClozeSource('');
    setFormError(null);
  };

  const handleSaveBasicEdit = (e: FormEvent, cardId: string) => {
    e.preventDefault();
    const res = onUpdateBasicCard(cardId, editQuestion, editAnswer);
    if (!res.ok) {
      setEditError(res.error ?? 'خطا در ویرایش کارت');
      return;
    }
    setEditingBasicId(null);
    setEditError(null);
  };

  const handleSaveClozeEdit = (e: FormEvent, clozeGroupId: string) => {
    e.preventDefault();
    const res = onUpdateClozeGroup(deck.id, clozeGroupId, editClozeSource);
    if (!res.ok) {
      setEditError(res.error ?? 'خطا در ویرایش کارت جای‌خالی');
      return;
    }
    setEditingClozeGroupId(null);
    setEditError(null);
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <Link to="/" className="muted">
            ← بازگشت به مجموعه‌ها
          </Link>
          <h1 className="page-title">{deck.name}</h1>
          <div className="row">
            <span className="badge">کل کارت‌ها: {deckCards.length}</span>
            <span className={`badge ${dueCount > 0 ? 'badge-due' : 'badge-ok'}`}>
              آماده مرور: {dueCount}
            </span>
          </div>
        </div>
        <Link to={`/study?deckId=${deck.id}`} className="btn btn-primary">
          شروع جلسه مطالعه
        </Link>
      </div>

      <form className="panel stack" onSubmit={handleCreate}>
        <div className="row">
          <button
            type="button"
            className={`btn ${cardMode === 'basic' ? 'btn-primary' : ''}`}
            onClick={() => {
              setCardMode('basic');
              setFormError(null);
            }}
          >
            کارت عادی
          </button>
          <button
            type="button"
            className={`btn ${cardMode === 'cloze' ? 'btn-primary' : ''}`}
            onClick={() => {
              setCardMode('cloze');
              setFormError(null);
            }}
          >
            کارت جای‌خالی (Cloze)
          </button>
        </div>

        {cardMode === 'basic' ? (
          <>
            <div className="field">
              <label htmlFor="card-question">سوال</label>
              <textarea
                id="card-question"
                className="textarea"
                placeholder="متن سوال را بنویسید..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="card-answer">پاسخ</label>
              <textarea
                id="card-answer"
                className="textarea"
                placeholder="متن پاسخ را بنویسید..."
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
            </div>
          </>
        ) : (
          <div className="field">
            <label htmlFor="cloze-input">متن دارای جای‌خالی (با قالب [[عبارت]])</label>
            <textarea
              id="cloze-input"
              className="textarea"
              placeholder="مثال: پایتخت ایران [[تهران]] و واحد پول آن [[ریال]] است."
              value={clozeSource}
              onChange={(e) => setClozeSource(e.target.value)}
            />
            <span className="muted">
              برای هر عبارت داخل [[ ]] یک کارت مستقل در جعبه ۱ ساخته می‌شود.
            </span>
          </div>
        )}

        {formError && <div className="alert alert-error">{formError}</div>}

        <div>
          <button type="submit" className="btn btn-primary">
            افزودن کارت
          </button>
        </div>
      </form>

      {deckCards.length === 0 ? (
        <div className="empty-state">
          این مجموعه هنوز کارتی ندارد. اولین کارت عادی یا جای‌خالی را بسازید.
        </div>
      ) : (
        <div className="stack">
          {deckCards.map((card) => {
            const due = isCardDue(card, now);
            const isEditingThisBasic =
              card.kind === 'basic' && editingBasicId === card.id;
            const isEditingThisCloze =
              card.kind === 'cloze' && editingClozeGroupId === card.clozeGroupId;

            return (
              <article key={card.id} className="panel stack">
                {isEditingThisBasic ? (
                  <form className="stack" onSubmit={(e) => handleSaveBasicEdit(e, card.id)}>
                    <div className="field">
                      <label>سوال</label>
                      <textarea
                        className="textarea"
                        value={editQuestion}
                        onChange={(e) => setEditQuestion(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>پاسخ</label>
                      <textarea
                        className="textarea"
                        value={editAnswer}
                        onChange={(e) => setEditAnswer(e.target.value)}
                      />
                    </div>
                    {editError && <div className="alert alert-error">{editError}</div>}
                    <div className="row">
                      <button type="submit" className="btn btn-primary">
                        ذخیره تغییرات
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditingBasicId(null);
                          setEditError(null);
                        }}
                      >
                        انصراف
                      </button>
                    </div>
                  </form>
                ) : isEditingThisCloze && card.kind === 'cloze' ? (
                  <form
                    className="stack"
                    onSubmit={(e) => handleSaveClozeEdit(e, card.clozeGroupId)}
                  >
                    <div className="field">
                      <label>ویرایش متن اصلی جای‌خالی (وضعیت کارت‌های تغییرنکرده حفظ می‌شود)</label>
                      <textarea
                        className="textarea"
                        value={editClozeSource}
                        onChange={(e) => setEditClozeSource(e.target.value)}
                      />
                    </div>
                    {editError && <div className="alert alert-error">{editError}</div>}
                    <div className="row">
                      <button type="submit" className="btn btn-primary">
                        ذخیره تغییرات گروه جای‌خالی
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditingClozeGroupId(null);
                          setEditError(null);
                        }}
                      >
                        انصراف
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <div className="row">
                        <span className="badge">جعبه {card.box}</span>
                        {card.kind === 'cloze' && (
                          <span className="badge badge-warn">جای‌خالی</span>
                        )}
                        <span className={`badge ${due ? 'badge-due' : 'badge-ok'}`}>
                          {due ? 'سررسید شده' : formatRelativeTime(card.nextReviewAt, now)}
                        </span>
                      </div>
                      <span className="muted">مرور بعدی: {formatDateTime(card.nextReviewAt)}</span>
                    </div>

                    <div>
                      <strong>سوال: </strong>
                      {card.question}
                    </div>
                    <div>
                      <strong>پاسخ: </strong>
                      {card.answer}
                    </div>

                    <div className="row">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditError(null);
                          if (card.kind === 'basic') {
                            setEditingClozeGroupId(null);
                            setEditingBasicId(card.id);
                            setEditQuestion(card.question);
                            setEditAnswer(card.answer);
                          } else {
                            setEditingBasicId(null);
                            setEditingClozeGroupId(card.clozeGroupId);
                            setEditClozeSource(card.clozeSource);
                          }
                        }}
                      >
                        {card.kind === 'cloze' ? 'ویرایش متن جای‌خالی' : 'ویرایش'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => setCardToDelete(card)}
                      >
                        حذف
                      </button>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      {cardToDelete && (
        <ConfirmModal
          title="حذف کارت"
          message="آیا از حذف این فلش‌کارت مطمئن هستید؟"
          onConfirm={() => {
            onDeleteCard(cardToDelete.id);
            setCardToDelete(null);
          }}
          onCancel={() => setCardToDelete(null)}
        />
      )}
    </div>
  );
}