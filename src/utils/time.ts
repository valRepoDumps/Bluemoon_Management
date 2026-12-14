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

export function getDateStruct(date: string){
    return new Date(`${date}T00:00:00.000Z`);
}

export function isValidDate(date: string){
    const parsedDate = getDateStruct(date);
    return Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date
}

export function isFutureDate(date: string){
    const parsedDate = getDateStruct(date);

    return Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date ||
        parsedDate.getTime() > Date.now()
}

/*
* Convert from iso string to date. 
*/
export function toDate(isoString: string): ISODate{
    return isoString.slice(0,10);
}

/*
* Accept string of form y-m-d, and return form d/m/y. 
*/
export function getFormattedDate(str: string): string{
    //accept string in form of y-m-d
    const [y, m, d] = str.split("-");
    return d ? `${d}/${m}/${y}` : str;
}