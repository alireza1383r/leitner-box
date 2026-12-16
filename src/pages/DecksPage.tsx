import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import type { ActionResult } from '../hooks/useLeitnerData';
import { isCardDue } from '../logic/leitner';
import type { Deck, Flashcard, StudySession } from '../types/models';

interface DecksPageProps {
  decks: Deck[];
  cards: Flashcard[];
  activeSession: StudySession | null;
  now: number;
  onAddDeck: (name: string) => ActionResult;
  onRenameDeck: (deckId: string, name: string) => ActionResult;
  onDeleteDeck: (deckId: string) => void;
}

export function DecksPage({
  decks,
  cards,
  activeSession,
  now,
  onAddDeck,
  onRenameDeck,
  onDeleteDeck,
}: DecksPageProps) {
  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [deckToDelete, setDeckToDelete] = useState<Deck | null>(null);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const res = onAddDeck(newName);
    if (!res.ok) {
      setFormError(res.error ?? 'خطا در ایجاد مجموعه');
      return;
    }
    setNewName('');
    setFormError(null);
  };

  const handleSaveEdit = (e: FormEvent, deckId: string) => {
    e.preventDefault();
    const res = onRenameDeck(deckId, editingName);
    if (!res.ok) {
      setEditError(res.error ?? 'خطا در ویرایش نام مجموعه');
      return;
    }
    setEditingId(null);
    setEditError(null);
  };

  const activeDeck = activeSession
    ? decks.find((d) => d.id === activeSession.deckId)
    : null;

  return (
    <div className="stack">
      <div className="page-header">
        <h1 className="page-title">مجموعه‌ها</h1>
      </div>

      {activeSession && activeDeck && (
        <div className="alert alert-warning">
          <span>
            یک جلسه مطالعه نیمه‌تمام برای مجموعه «{activeDeck.name}» دارید (کارت{' '}
            {activeSession.currentIndex + 1} از {activeSession.cardIds.length}).
          </span>
          <Link to="/study" className="btn btn-primary">
            ادامه جلسه
          </Link>
        </div>
      )}

      <form className="panel stack" onSubmit={handleCreate}>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field">
            <label htmlFor="new-deck-name">ایجاد مجموعه جدید</label>
            <input
              id="new-deck-name"
              className="input"
              type="text"
              placeholder="مثلاً: لغات انگلیسی یا مفاهیم سیستم‌عامل"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (formError) setFormError(null);
              }}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            افزودن مجموعه
          </button>
        </div>
        {formError && <div className="alert alert-error">{formError}</div>}
      </form>

      {decks.length === 0 ? (
        <div className="empty-state">
          هنوز مجموعه‌ای نساخته‌اید. از فرم بالا اولین مجموعه خود را بسازید.
        </div>
      ) : (
        <div className="grid-cards">
          {decks.map((deck) => {
            const deckCards = cards.filter((c) => c.deckId === deck.id);
            const dueCount = deckCards.filter((c) => isCardDue(c, now)).length;
            const isEditing = editingId === deck.id;

            return (
              <article key={deck.id} className="panel stack">
                {isEditing ? (
                  <form className="stack" onSubmit={(e) => handleSaveEdit(e, deck.id)}>
                    <input
                      className="input"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      autoFocus
                    />
                    {editError && <div className="alert alert-error">{editError}</div>}
                    <div className="row">
                      <button type="submit" className="btn btn-primary">
                        ذخیره
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditingId(null);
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
                      <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>{deck.name}</h2>
                      <span className={`badge ${dueCount > 0 ? 'badge-due' : 'badge-ok'}`}>
                        {dueCount} آماده مرور
                      </span>
                    </div>

                    <div className="muted">تعداد کل کارت‌ها: {deckCards.length}</div>

                    <div className="row" style={{ marginTop: 'auto' }}>
                      <Link to={`/decks/${deck.id}`} className="btn btn-primary">
                        مشاهده کارت‌ها
                      </Link>
                      <Link to={`/study?deckId=${deck.id}`} className="btn">
                        مطالعه
                      </Link>
                      <Link to={`/written-test?deckId=${deck.id}`} className="btn">
                        آزمون نوشتاری
                      </Link>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditingId(deck.id);
                          setEditingName(deck.name);
                          setEditError(null);
                        }}
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => setDeckToDelete(deck)}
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

      {deckToDelete && (
        <ConfirmModal
          title="حذف مجموعه"
          message={`آیا از حذف مجموعه «${deckToDelete.name}» مطمئن هستید؟ تمام کارت‌ها و جلسه نیمه‌تمام این مجموعه نیز حذف خواهند شد.`}
          onConfirm={() => {
            onDeleteDeck(deckToDelete.id);
            setDeckToDelete(null);
          }}
          onCancel={() => setDeckToDelete(null)}
        />
      )}
    </div>
  );
}