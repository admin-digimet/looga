import type { DemoProvider } from './types'
import { fixture } from './fixtures'
export const demoProvider:DemoProvider={load(id){return id==='S15'?{kind:'unavailable',message:'Données de démonstration indisponibles. Réessaie.'}:{kind:'ready',data:fixture(id)}}}
