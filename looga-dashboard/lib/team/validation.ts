export const validIdentity=(first:string,last:string)=>[first,last].every(x=>x.trim().length>0&&x.trim().length<=100)
export const validEmail=(email:string)=>email.trim().length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
