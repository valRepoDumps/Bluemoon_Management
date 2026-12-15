import { isDate } from "node:util/types";

export type ISODateTime = string; //"2026-12-15T08:30:45.123Z"
export type ISODate = string; //2026-12-15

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

export function isValidDate(date: ISODate){
    const parsedDate = getDateStruct(date);
    return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date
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
* Accept string of form y-m-d, and return form d/m/y. 
*/
export function getFormattedDate(str: ISODate): string{
    //accept string in form of y-m-d
    const [y, m, d] = str.split("-");
    return d ? `${d}/${m}/${y}` : str;
}

export function isDateOnlyFormat(str: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(str);
}

export function isISOTimestampFormat(str: string){
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(str);
}