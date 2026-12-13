
import {API_URL} from './apiBase';
export async function chatRequest<T>(path:string,method='GET',body?:unknown):Promise<T>{
 const response=await fetch(API_URL+'/api'+path,{method,credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json','X-JG-Client':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>null);
 if(!response.ok)throw Error(data?.error||'Request failed. Please try again.');
 return data as T;
}
