import {canViewWalletPreview} from './preview-access'
import {WalletSkeleton} from '../../../components/wallet/WalletStates'
import WalletStyles from './WalletStyles'

export default function Loading(){
  if(!canViewWalletPreview({nodeEnv:process.env.NODE_ENV,enabled:process.env.LOOGA_WALLET_PREVIEW,vercel:process.env.VERCEL,vercelEnv:process.env.VERCEL_ENV}))return null
  return <><WalletStyles/><div className="looga-wallet"><div className="wallet-content"><WalletSkeleton/></div></div></>
}
