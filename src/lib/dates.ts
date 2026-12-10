import type { Weekday } from "../types";

const WEEKDAY_BY_INDEX: Record<number, Weekday | undefined> = {
  1: "mon",
  2: "tue",
  3: "wed",
  4: "thu",
  5: "fri",
};

export const WEEKDAY_NAME: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
};

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
};

export function parseISODate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Bad date: ${iso}`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isISODate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && toISODate(parseISODate(date)) === date;
}

export function weekdayOf(iso: string): Weekday | null {
  return WEEKDAY_BY_INDEX[parseISODate(iso).getDay()] ?? null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function formatLongDate(iso: string): string {
  const date = parseISODate(iso);
  return `${WEEKDAYS_LONG[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function formatWeekdayDate(iso: string): string {
  const date = parseISODate(iso);
  return `${WEEKDAYS_LONG[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

export function formatShortDate(iso: string): string {
  const date = parseISODate(iso);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

export function formatMonthDay(iso: string): string {
  return formatShortDate(iso);
}

/** The next `count` weekdays after `from`, skipping the date itself. */
export function nextServiceDates(from: Date, count: number): string[] {
  const dates: string[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  cursor.setDate(cursor.getDate() + 1);
  while (dates.length < count) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) dates.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function mondayOf(iso: string): string {
  const date = parseISODate(iso);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toISODate(date);
}

export function formatWeekSpan(start: string, end: string): string {
  const left = parseISODate(start);
  const right = parseISODate(end);
  const startLabel = `${MONTHS[left.getMonth()]} ${left.getDate()}`;
  const endLabel =
    left.getMonth() === right.getMonth()
      ? String(right.getDate())
      : `${MONTHS[right.getMonth()]} ${right.getDate()}`;
  return `${startLabel}–${endLabel}`;
}
