export function getDaysUntilBirthday(birthday?: string): number | null {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return null;
  const [, monthStr, dayStr] = birthday.split('-');
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isFinite(month) || !Number.isFinite(day) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const makeTarget = (year: number) => {
    // Handle Feb 29 safely in non-leap years (celebrate on Feb 28)
    const d = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (d.getMonth() !== month - 1) {
      return new Date(year, month - 1, 28, 0, 0, 0, 0);
    }
    return d;
  };

  let target = makeTarget(today.getFullYear());
  if (target.getTime() < today.getTime()) {
    target = makeTarget(today.getFullYear() + 1);
  }

  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function isBirthdayWithinMonth(birthday?: string): boolean {
  const days = getDaysUntilBirthday(birthday);
  return days !== null && days >= 0 && days <= 31;
}

export function formatBirthdayShort(birthday?: string): string {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return '';
  const [y, m, d] = birthday.split('-').map(Number);
  return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' }).format(
    new Date(y || 2000, (m || 1) - 1, d || 1)
  );
}

export function pluralizeDaysUa(days: number): string {
  if (days === 0) return 'сьогодні';
  const mod10 = days % 10;
  const mod100 = days % 100;
  if (mod10 === 1 && mod100 !== 11) return `${days} день`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${days} дні`;
  return `${days} днів`;
}
