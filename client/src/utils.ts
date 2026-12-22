export function shiftDay(day: string, offset: number): string {
  return new Date(Date.parse(day) + 86400000 * offset)
    .toISOString()
    .slice(0, 10);
}

export function formatDate(day: string): string {
  return new Date(day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortDate(day: string): string {
  return new Date(day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}
