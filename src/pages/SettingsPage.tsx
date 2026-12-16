import { useRef, useState, type ChangeEvent } from 'react';
import type { ActionResult } from '../hooks/useLeitnerData';
import { createExportJson } from '../logic/storage';
import type { AppSettings, Deck, Flashcard, StudyMode } from '../types/models';

interface SettingsPageProps {
  settings: AppSettings;
  decks: Deck[];
  cards: Flashcard[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportJson: (rawJson: string) => ActionResult;
}

export function SettingsPage({
  settings,
  decks,
  cards,
  onUpdateSettings,
  onImportJson,
}: SettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleExport = () => {
    const json = createExportJson(decks, cards);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `leitner-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const res = onImportJson(text);
      if (res.ok) {
        setImportStatus({
          type: 'success',
          message: 'فایل با موفقیت وارد شد و مجموعه‌ها و کارت‌ها جایگزین شدند.',
        });
      } else {
        setImportStatus({
          type: 'error',
          message: res.error ?? 'فایل واردشده معتبر نیست و داده‌های فعلی تغییر نکردند.',
        });
      }
    } catch {
      setImportStatus({
        type: 'error',
        message: 'خواندن فایل با خطا مواجه شد.',
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleModeChange = (mode: StudyMode) => {
    onUpdateSettings({ defaultStudyMode: mode });
  };

  return (
    <div className="stack">
      <div className="page-header">
        <h1 className="page-title">تنظیمات</h1>
      </div>

      <section className="panel stack">
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>زمان‌بندی مرور</h2>
        <label className="row" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.testMode}
            onChange={(e) => onUpdateSettings({ testMode: e.target.checked })}
          />
          <span>
            فعال‌سازی حالت آزمایشی (فاصله جعبه‌های ۱ تا ۵ به جای روز بر حسب دقیقه محاسبه شود: ۱، ۲، ۴، ۸ و ۱۶ دقیقه)
          </span>
        </label>
      </section>

      <section className="panel stack">
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>حالت پیش‌فرض جلسه مطالعه</h2>
        <div className="row">
          <button
            type="button"
            className={`btn ${settings.defaultStudyMode === 'normal' ? 'btn-primary' : ''}`}
            onClick={() => handleModeChange('normal')}
          >
            عادی (بدون محدودیت زمان)
          </button>
          <button
            type="button"
            className={`btn ${settings.defaultStudyMode === 'timed' ? 'btn-primary' : ''}`}
            onClick={() => handleModeChange('timed')}
          >
            زمان‌دار (۱۵ ثانیه برای هر کارت)
          </button>
        </div>
      </section>

      <section className="panel stack">
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>پشتیبان‌گیری و بازیابی (JSON)</h2>
        <p className="muted" style={{ margin: 0 }}>
          می‌توانید از همه مجموعه‌ها و کارت‌ها فایل JSON خروجی بگیرید یا فایل معتبر قبلی را وارد کنید. فایل نامعتبر پذیرفته نمی‌شود و به داده‌های فعلی آسیبی نمی‌زند.
        </p>

        <div className="row">
          <button type="button" className="btn btn-primary" onClick={handleExport}>
            خروجی گرفتن (Export JSON)
          </button>

          <label className="btn" style={{ cursor: 'pointer' }}>
            وارد کردن فایل (Import JSON)
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </label>
        </div>

        {importStatus && (
          <div
            className={`alert ${
              importStatus.type === 'success' ? 'alert-success' : 'alert-error'
            }`}
          >
            {importStatus.message}
          </div>
        )}
      </section>
    </div>
  );
}