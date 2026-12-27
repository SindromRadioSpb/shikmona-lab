// Keep the established Russian display convention and IEC/ISO decimal values.
// Locale affects presentation only; parsers still accept both separators.
export function usesDecimalPoint():boolean{
 return typeof document!=='undefined'&&['en','he'].includes(document.documentElement.lang)
}
export function displayFixed(n:number,digits:number):string{
 const s=n.toFixed(digits)
 return usesDecimalPoint()?s:s.replace('.',',')
}
