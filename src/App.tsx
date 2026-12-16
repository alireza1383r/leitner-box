import { Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { useLeitnerData } from './hooks/useLeitnerData';
import { AllCardsPage } from './pages/AllCardsPage';
import { DeckDetailPage } from './pages/DeckDetailPage';
import { DecksPage } from './pages/DecksPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudyPage } from './pages/StudyPage';
import { WrittenTestPage } from './pages/WrittenTestPage';

export default function App() {
  const store = useLeitnerData();

  return (
    <div className="app-shell">
      <Navbar
        hasActiveSession={store.data.activeSession !== null}
        testMode={store.data.settings.testMode}
      />

      <main className="main-container">
        {store.storageWarning && (
          <div className="alert alert-warning" style={{ marginBottom: 'var(--space-4)' }}>
            <span>{store.storageWarning}</span>
            <button type="button" className="btn" onClick={store.dismissWarning}>
              بستن
            </button>
          </div>
        )}

        <Routes>
          <Route
            path="/"
            element={
              <DecksPage
                decks={store.data.decks}
                cards={store.data.cards}
                activeSession={store.data.activeSession}
                now={store.now}
                onAddDeck={store.addDeck}
                onRenameDeck={store.renameDeck}
                onDeleteDeck={store.deleteDeck}
              />
            }
          />
          <Route
            path="/decks/:deckId"
            element={
              <DeckDetailPage
                decks={store.data.decks}
                cards={store.data.cards}
                now={store.now}
                onAddBasicCard={store.addBasicCard}
                onUpdateBasicCard={store.updateBasicCard}
                onAddClozeGroup={store.addClozeGroup}
                onUpdateClozeGroup={store.updateClozeGroup}
                onDeleteCard={store.deleteCard}
              />
            }
          />
          <Route
            path="/study"
            element={
              <StudyPage
                decks={store.data.decks}
                cards={store.data.cards}
                activeSession={store.data.activeSession}
                settings={store.data.settings}
                now={store.now}
                onStartSession={store.setActiveSession}
                onRecordAnswer={store.applyCardAndSessionUpdate}
                onEndSession={() => store.setActiveSession(null)}
              />
            }
          />
          <Route
            path="/cards"
            element={
              <AllCardsPage
                decks={store.data.decks}
                cards={store.data.cards}
                now={store.now}
              />
            }
          />
          <Route
            path="/settings"
            element={
              <SettingsPage
                settings={store.data.settings}
                decks={store.data.decks}
                cards={store.data.cards}
                onUpdateSettings={store.updateSettings}
                onImportJson={store.importJsonData}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
          <Route
            path="/written-test"
            element={
              <WrittenTestPage
                decks={store.data.decks}
                cards={store.data.cards}
              />
            }
          />
        </Routes> 
      </main>
    </div>
  );
}