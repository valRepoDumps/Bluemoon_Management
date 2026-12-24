

export type ISODateTime = string; //"2026-12-15T08:30:45.123Z"
export type ISODate = string; //2026-12-15

export enum Quarter {
  Q1 = "Q1",
  Q2 = "Q2",
  Q3 = "Q3",
  Q4 = "Q4",
}

export function getToday() : ISODate{
    return getTodayISOString().slice(0, 10);
}

export function getTodayISOString(): ISODateTime{
    return new Date().toISOString();
}

export function getISOStringFromNow(seconds: number): ISODateTime {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

export function getDateStruct(date: ISODate){
    return new Date(`${date}T00:00:00.000Z`);
}

/*
*Check whether input yyyy-mm-dd is a valid date. 
*/
export function isValidDate(date: ISODate){
    const parsedDate = getDateStruct(date);
    return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date
}

/**
 * Check whether input is a valid ISO timestamp (e.g. 2026-12-15T21:36:00Z).
 */
export function isValidDateTime(date: ISODateTime) {
  return (
    isISOTimestampFormat(date) &&
    isValidDate(date.slice(0, 10) as ISODate) &&
    !Number.isNaN(new Date(date).getTime())
  );
}

/**
 * Converts a date-only string, ISO timestamp, or Date to epoch ms.
 * Returns NaN if the input is invalid.
 */
function toEpochMs(value: string | Date): number {
  if (value instanceof Date) return value.getTime();
  if (isDateOnlyFormat(value)) {
    return isValidDate(value) ? getDateStruct(value).getTime() : NaN;
  }
  if (!isISOTimestampFormat(value)) return NaN;
  return Date.parse(value);
}

export function isFutureDate(value: string | Date): boolean {
  const ms = toEpochMs(value);
  return !Number.isNaN(ms) && ms > Date.now();
}
/*
* Convert from iso string to date. 
*/
export function toDate(isoString: ISODateTime): ISODate{
    return isoString.slice(0,10);
}

/*
* Accepts a y-m-d date or an ISO timestamp and returns d/m/y.
* Returns outputWhenNotDate for anything else.
*/
export function getFormattedDate(
  str: unknown,
  outputWhenNotDate: string = "Chưa cập nhật",
): string {
  if (typeof str !== "string") return outputWhenNotDate;

  let dateOnly: ISODate;
  if (isDateOnlyFormat(str)) {
    dateOnly = str;
  } else if (isValidDateTime(str)) {
    dateOnly = toDate(str);
  } else {
    return outputWhenNotDate;
  }

  const [y, m, d] = dateOnly.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Formats an ISO datetime string using Vietnamese locale with hour, minute, day, month, and year.
 * Returns outputWhenNotDate for invalid or non-string inputs.
 */
export function getFormattedDateTime(
  str: unknown,
  outputWhenNotDate: string = "Chưa cập nhật",
): string {
  if (typeof str !== "string" || !isValidDateTime(str)) {
    return outputWhenNotDate;
  }
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) {
    return outputWhenNotDate;
  }
  return date.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function isDateOnlyFormat(str: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(str);
}

export function isISOTimestampFormat(str: string){
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(str);
}

/**
 * Extracts the 4-digit year from a YYYY-MM-DD dueDate string.
 */
export function getYearFromDate(dueDate: ISODate): string | null {
  const year = dueDate.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : null;
}

/**
 * Extracts the calendar quarter (Q1-Q4) from a YYYY-MM-DD dueDate string.
 * Assumption: Because the database schema has no separate billing-period column,
 * `dueDate` is used as the basis for quarter classification.
 */
export function getQuarterFromDate(dueDate: ISODate): Quarter | null {
  const parts = dueDate.split("-");
  if (parts.length < 2) return null;
  const month = Number(parts[1]);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (month <= 3) return Quarter.Q1;
  if (month <= 6) return Quarter.Q2;
  if (month <= 9) return Quarter.Q3;
  return Quarter.Q4;
}

