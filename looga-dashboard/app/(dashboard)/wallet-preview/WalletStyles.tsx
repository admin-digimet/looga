import 'server-only'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// The route gate is evaluated before this component is mounted. The same
// trusted, flat scoped stylesheet is used in the disposable CI laboratory.
// No user values, financial data, or external resources are interpolated.
export default function WalletStyles(){
  const css=readFileSync(join(process.cwd(),'app','(dashboard)','wallet-preview','wallet.css'),'utf8')
  return <style data-wallet-styles="scoped">{css}</style>
}
