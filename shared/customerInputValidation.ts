export function validIndianMobile(value:unknown):boolean {
 if(typeof value!=='string')return false;
 const raw=value.trim();
 if(!/^\+?[\d ()-]+$/.test(raw))return false;
 let n=raw.replace(/[ ()-]/g,'');
 if(n.startsWith('+91'))n=n.slice(3);
 else if(n.length===12&&n.startsWith('91'))n=n.slice(2);
 if(!/^[6-9]\d{9}$/.test(n)||/(\d)\1{4}/.test(n))return false;
 return !['0123456789','9876543210'].some(seq=>Array.from({length:6},(_,i)=>seq.slice(i,i+5)).some(run=>n.includes(run)));
}
export function validEmail(value:string):boolean {return value.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());}
const domains=new Set(['gmail.com','googlemail.com','outlook.com','hotmail.com','live.com','msn.com','yahoo.com','yahoo.co.in','yahoo.in','ymail.com','rocketmail.com']);
export function validSignupEmail(value:string):boolean {return validEmail(value)&&domains.has(value.trim().toLowerCase().split('@')[1]);}
