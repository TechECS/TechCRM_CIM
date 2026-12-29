const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const date = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTime = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export const formatMoney = (cents: number) => money.format(cents / 100);
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

/** Tiempo que queda hasta una fecha, o el retraso acumulado. */
export function formatRemaining(iso: string, now: Date): string {
  const minutes = Math.round((new Date(iso).getTime() - now.getTime()) / 60_000);
  const total = Math.abs(minutes);
  const text = total >= 2880 ? `${Math.floor(total / 1440)} días` : total >= 60 ? `${Math.floor(total / 60)} h ${total % 60} min` : `${total} min`;
  return minutes < 0 ? `Vencido hace ${text}` : `Quedan ${text}`;
}

const month = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const formatPeriod = (period: string) => month.format(new Date(`${period}-01T00:00:00Z`));
export const formatChange = (cents: number) => `${cents > 0 ? '+' : ''}${formatMoney(cents)}`;
export const currentPeriod = (now: Date) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
