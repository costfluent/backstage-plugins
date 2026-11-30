/**
 * Display formatting in the app's language. Amounts arrive as exact decimal strings and become
 * numbers only here, to be shown.
 */
export function formatAmount(
  amount: string,
  currency: string,
  locale: string | undefined,
  signed = false,
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(Number(amount));
}

export function formatPercent(
  percent: number,
  locale: string | undefined,
): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  }).format(percent / 100);
}

/** A calendar date, which names a day and no instant, shown as that day wherever the reader is. */
export function formatDate(date: string, locale: string | undefined): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}
