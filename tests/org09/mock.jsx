import React from 'react'
export const useRouter=()=>({push:url=>{window.__navigated=url},replace:url=>{window.__navigated=url},refresh(){},back(){}})
export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}
export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'synthetic'}}})},
  storage:{from:()=>({upload:async(path,file)=>{window.__uploads.push(path);return {error:null}},getPublicUrl:()=>({data:{publicUrl:'https://example.invalid/legacy'}})})}}}
