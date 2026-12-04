'use client'
import {createContext,useContext} from 'react'
import type {ReactNode} from 'react'
import {useWalletPrivacy} from '../../hooks/wallet/useWalletPrivacy'

const PrivacyContext=createContext<{hidden:boolean;toggle:()=>void;authorized:boolean}>({hidden:true,toggle:()=>{},authorized:false})
export function WalletPrivacyProvider({children,scopeKey='',authorized=true}:{children:ReactNode;scopeKey?:string;authorized?:boolean}){
  const value=useWalletPrivacy(scopeKey,authorized)
  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
}
export const usePrivacy=()=>useContext(PrivacyContext)
