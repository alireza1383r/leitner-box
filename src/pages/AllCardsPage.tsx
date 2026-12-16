import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTime, formatRelativeTime } from '../logic/format';
import { filterAndSearchCards, isCardDue } from '../logic/leitner';
import type { Deck, Flashcard, ReviewFilter } from '../types/models';

interface AllCardsPageProps {
  decks: Deck[];
  cards: Flashcard[];
  now: number;
}

export function AllCardsPage({ decks, cards, now }: AllCardsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  const deckNameMap = useMemo(
    () => new Map(decks.map((d) => [d.id, d.name])),
    [decks]
  );

  // نتیجه فیلتر همیشه به‌صورت مشتق‌شده محاسبه می‌شود و هرگز جایگزین cards نمی‌شود
  const filteredCards = useMemo(
    () => filterAndSearchCards(cards, searchQuery, reviewFilter, now),
    [cards, searchQuery, reviewFilter, now]
  );

  return (
    <div className="stack">
      <div className="page-header">
        <h1 className="page-title">همه کارت‌ها</h1>
        <span className="badge">
          نمایش {filteredCards.length} از {cards.length} کارت
        </span>
      </div>

      <div className="panel row">
        <div className="field">
          <label htmlFor="cards-search">جست‌وجو در سوال یا پاسخ</label>
          <input
            id="cards-search"
            className="input"
            type="search"
            placeholder="عبارت مورد نظر را تایپ کنید..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="field" style={{ maxWidth: '220px' }}>
          <label htmlFor="cards-filter">وضعیت مرور</label>
          <select
            id="cards-filter"
            className="select"
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value as ReviewFilter)}
          >
            <option value="all">همه کارت‌ها</option>
            <option value="due">سررسید شده</option>
            <option value="not_due">سررسید نشده</option>
          </select>
        </div>

        {(searchQuery || reviewFilter !== 'all') && (
          <button
            type="button"
            className="btn"
            style={{ alignSelf: 'flex-end' }}
            onClick={() => {
              setSearchQuery('');
              setReviewFilter('all');
            }}
          >
            پاک کردن فیلترها
          </button>
        )}
      </div>

      {cards.length === 0 ? (
        <div className="empty-state">هنوز هیچ کارتی در برنامه ثبت نشده است.</div>
      ) : filteredCards.length === 0 ? (
        <div className="empty-state">کارتی با این جست‌وجو و فیلتر پیدا نشد.</div>
      ) : (
        <div className="stack">
          {filteredCards.map((card) => {
            const due = isCardDue(card, now);
            const deckName = deckNameMap.get(card.deckId) ?? 'نامشخص';

            return (
              <article key={card.id} className="panel stack">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row">
                    <Link to={`/decks/${card.deckId}`} className="badge">
                      مجموعه: {deckName}
                    </Link>
                    <span className="badge">جعبه {card.box}</span>
                    {card.kind === 'cloze' && (
                      <span className="badge badge-warn">جای‌خالی</span>
                    )}
                    <span className={`badge ${due ? 'badge-due' : 'badge-ok'}`}>
                      {due ? 'سررسید شده' : formatRelativeTime(card.nextReviewAt, now)}
                    </span>
                  </div>
                  <span className="muted">{formatDateTime(card.nextReviewAt)}</span>
                </div>
                <div>
                  <strong>سوال: </strong>
                  {card.question}
                </div>
                <div>
                  <strong>پاسخ: </strong>
                  {card.answer}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}