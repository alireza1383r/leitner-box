export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

export function formatRelativeTime(targetTimestamp: number, now: number): string {
  const diffMs = targetTimestamp - now;
  if (diffMs <= 0) {
    return 'آماده مرور';
  }

  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) {
    return `${totalMinutes} دقیقه دیگر`;
  }

  const totalHours = Math.ceil(totalMinutes / 60);
  if (totalHours < 24) {
    return `${totalHours} ساعت دیگر`;
  }

  const totalDays = Math.ceil(totalHours / 24);
  return `${totalDays} روز دیگر`;
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) {
    return `${seconds} ثانیه`;
  }
  return `${minutes} دقیقه و ${seconds} ثانیه`;
}