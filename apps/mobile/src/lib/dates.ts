const pad = (n: number) => String(n).padStart(2, '0');

/** A local calendar day as 'YYYY-MM-DD', the format the API uses for workout dates. */
export const toDayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const fromDayKey = (key: string) => new Date(`${key}T00:00:00`);

export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Weeks start on Monday, like the web calendar. */
export const mondayOf = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));

export const formatDay = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString('en-US', options);
