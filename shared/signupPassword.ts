// Shared signup policy: keep browser and registration endpoint in sync.
export function signupPasswordRules(password:string){
 return [
 {id:'length',label:'8–128 characters',met:password.length>=8&&password.length<=128},
 {id:'uppercase',label:'One uppercase letter',met:/[A-Z]/.test(password)},
 {id:'lowercase',label:'One lowercase letter',met:/[a-z]/.test(password)},
 {id:'number',label:'One number',met:/[0-9]/.test(password)},
 {id:'symbol',label:'One special character',met:/[^a-zA-Z0-9\s]/.test(password)},
 ];
}
export function validSignupPassword(password:unknown):password is string{
 return typeof password==='string'&&signupPasswordRules(password).every(rule=>rule.met);
}
