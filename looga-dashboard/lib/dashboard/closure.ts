export const reasons: Record<string, string> = {
  owner: 'Une organisation dépend de ton compte. Contacte Looga pour régulariser la propriété.',
  balance: 'Le solde et les remboursements doivent être vérifiés par Looga.',
  events: 'Des événements publiés sont actifs, à venir ou sans date de fin confirmée.',
  tickets: 'Des billets sont associés au compte. Fais vérifier les obligations envers les participants.',
  payments: 'Des paiements doivent être rapprochés avant toute suppression.',
  payouts: 'Des reversements sont enregistrés. Leur état doit être vérifié.',
  support: 'Un dossier de support ou un signalement nécessite un examen.',
  assignments: 'Demande la vérification de tes affectations.',
  invitations: 'Des invitations doivent être traitées.',
  documents: 'La conservation des justificatifs doit être déterminée.',
  policy:
    'La suppression reste fermée jusqu’à validation des règles de conservation et des dépendances.',
}
type Step = 'locked' | 'revoked' | 'photo' | 'retained' | 'deleted' | 'done'
export interface ClosureStore {
  exclusive<T>(actor: string, fn: () => Promise<T>): Promise<T>
  state(actor: string): Promise<Step | null>
  checkpoint(actor: string, step: Step): Promise<void>
  inspect(actor: string): Promise<{ reasons: string[]; balance: number | null }>
  revoke(actor: string): Promise<void>
  removePhoto(actor: string): Promise<void>
  retainHistory(actor: string): Promise<void>
  deleteAuth(actor: string): Promise<void>
}
// Never invoked by hosted routes. Adapters must durably fence incompatible operations until completion.
export async function closeSynthetic(
  store: ClosureStore,
  actor: string,
  phrase: string,
  recent: () => Promise<boolean>,
) {
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL ||
    process.env.ACC01_DISPOSABLE !== 'local-only' ||
    phrase !== 'SUPPRIMER'
  )
    throw Error('closed')
  return store.exclusive(actor, async () => {
    let step = await store.state(actor)
    if (step === 'done') return
    if (!step && !(await recent())) throw Error('identity')
    async function check() {
      const status = await store.inspect(actor)
      if (status.balance !== 0 || status.reasons.length) throw Error('blocked')
    }
    async function advance(next: Step) {
      await store.checkpoint(actor, next)
      step = next
    }
    if (!step) {
      await check()
      await advance('locked')
      step = 'locked'
    }
    if (step === 'locked') {
      await check()
      await store.revoke(actor)
      await advance('revoked')
      step = 'revoked'
    }
    if (step === 'revoked') {
      await check()
      await store.removePhoto(actor)
      await advance('photo')
      step = 'photo'
    }
    if (step === 'photo') {
      await check()
      await store.retainHistory(actor)
      await advance('retained')
      step = 'retained'
    }
    if (step === 'retained') {
      await check()
      await store.deleteAuth(actor)
      await advance('deleted')
      step = 'deleted'
    }
    if (step === 'deleted') await advance('done')
  })
}
