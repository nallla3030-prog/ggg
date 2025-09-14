export function addDays(d: Date, n: number){ const x = new Date(d); x.setDate(x.getDate()+n); return x }
export function startOfMonth(d: Date){ return new Date(d.getFullYear(), d.getMonth(), 1) }
export function endOfMonth(d: Date){ return new Date(d.getFullYear(), d.getMonth()+1, 0) }
