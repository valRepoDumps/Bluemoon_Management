export function isPositiveInteger(raw:string){
    return /^\d+$/.test(raw);
}   

export function isValidPhoneNumber(num: string){
    return /^[0-9+().\-\s]{7,20}$/.test(num);
}

export function isValidEmail(email: string){
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function containsNumber(str: string){
    return /[0-9]/.test(str);
}

export function containsLetter(str: string){
    return /[A-Za-z]/.test(str);
}

export function isEmpty(str: string){
    return !str || str.trim().length === 0;
}