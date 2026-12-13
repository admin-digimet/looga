export interface FavoriteSession {accountId:string|null;token:string|null;refreshToken:string|null}
type Tokens={access_token:string;refresh_token:string}
export function tokenMatches(token:unknown,id:string,now=Date.now()):token is string{
 if(typeof token!=='string')return false
 try{const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');const claims=JSON.parse(atob(part.padEnd(Math.ceil(part.length/4)*4,'=')));return claims.sub===id&&typeof claims.exp==='number'&&Number.isFinite(claims.exp)&&claims.exp>now/1000+30&&claims.is_anonymous!==true}catch{return false}
}
/** Client-side guard only; server validates token signature and RLS. */
export function createFavoriteSession(read:()=>FavoriteSession,refresh:(captured:FavoriteSession)=>Promise<boolean>){
 let running:{id:string;token:string|null;refreshToken:string|null;promise:Promise<boolean>}|null=null
 return async function fresh(id:string,signal:AbortSignal):Promise<string>{
 const before=read()
 if(signal.aborted||before.accountId!==id)throw Error('Inactive session')
 if(tokenMatches(before.token,id))return before.token
 if(!before.refreshToken)throw Error('Reconnect required')
 if(!running||running.id!==id||running.token!==before.token||running.refreshToken!==before.refreshToken){
 const promise=Promise.resolve().then(()=>refresh(before)).finally(()=>{if(running?.promise===promise)running=null})
 running={id,token:before.token,refreshToken:before.refreshToken,promise}
 }
 const ok=await running.promise
 const after=read()
 if(!ok||signal.aborted||after.accountId!==id||!tokenMatches(after.token,id))throw Error('Reconnect required')
 return after.token
 }
}
export async function requestFavoriteRefresh(url:string,key:string,captured:FavoriteSession):Promise<Tokens>{
 if(!captured.accountId||!captured.refreshToken)throw Error('Missing session')
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000)
 try{
 const response=await fetch(url+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:captured.refreshToken}),signal:controller.signal})
 if(!response.ok)throw Error('Refresh unavailable')
 const tokens=await response.json()
 if(!tokenMatches(tokens.access_token,captured.accountId)||typeof tokens.refresh_token!=='string'||!tokens.refresh_token)throw Error('Invalid refreshed session')
 return tokens
 }finally{clearTimeout(timer)}
}
