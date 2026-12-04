import type { WalletDataState } from '../../lib/wallet/types'
import { presentTransactions, journalAmount, transactionLabels, transactionStatuses, transactionTime } from '../../lib/wallet/transactions'
import type { JournalRow, JournalView } from '../../lib/wallet/transactions'
import { formatXof, formatWalletDate } from '../../lib/wallet/formatters'

const defaultState: WalletDataState = {state:'unavailable',message:'Les transactions sont indisponibles.'}
const states = {
  loading:['Chargement des transactions','Les informations financières sont en cours de chargement.'],
  empty:['Aucune transaction fournie','Aucun mouvement ne figure dans les données fournies.'],
  unavailable:['Les transactions sont indisponibles','Aucune donnée de transaction n’est chargée dans cet espace.'],
  restricted:['Accès restreint','Tu ne disposes pas des autorisations nécessaires.'],
  invalid:['Données de transaction incohérentes','Les mouvements ne peuvent pas être présentés en toute sécurité.'],
} as const

function TransactionDetails({ row }: {row: JournalRow}) {
  return <dl className="wallet-journal-detail">
    <div><dt>Montant</dt><dd>{formatXof(row.amount)}</dd></div>
    <div><dt>Sens</dt><dd>{row.direction==='in'?'Entrée':'Sortie'}</dd></div>
    <div><dt>Date et heure</dt><dd>{formatWalletDate(row.occurredAt)} · {transactionTime(row.occurredAt)}</dd></div>
    <div><dt>Statut</dt><dd>{transactionStatuses[row.status]}</dd></div>
    <div><dt>Nature</dt><dd>{transactionLabels[row.type]}</dd></div>
    <div><dt>Confirmation</dt><dd>{row.status==='completed'?'Mouvement confirmé':'Opération non confirmée'}</dd></div>
  </dl>
}
function TransactionRow({row}: {row: JournalRow}) {
  const incoming = row.direction === 'in'
  const confirmed = row.status === 'completed'
  return <li className="wallet-journal-row">
    <details>
      <summary className="wallet-journal-summary">
        <span className={'wallet-journal-icon '+(incoming&&confirmed?'wallet-journal-icon-in':'')} aria-hidden="true">
          {row.status==='failed'?'!':row.status==='pending'?'…':row.status==='cancelled'?'×':incoming?'↙':'↗'}
        </span>
        <span className="wallet-journal-label"><strong>{transactionLabels[row.type]}</strong><span>{transactionTime(row.occurredAt)}</span></span>
        <span className="wallet-journal-value">
          <strong className={incoming&&confirmed?'wallet-journal-in':confirmed?'':'wallet-journal-unconfirmed'}>{journalAmount(row)}</strong>
          <span className={'wallet-journal-status wallet-journal-status-'+row.status}>{transactionStatuses[row.status]}</span>
          {!confirmed&&<span>{incoming?'Entrée prévue':'Sortie prévue'} · non confirmée</span>}
        </span>
        <span className="wallet-journal-chevron" aria-hidden="true">⌄</span>
      </summary>
      <TransactionDetails row={row}/>
    </details>
  </li>
}
function TransactionList({view}: {view: Extract<JournalView,{days:unknown}>}) {
  return <>
    {view.state==='refreshing'&&<p role="status">Actualisation des transactions disponibles…</p>}
    <p>{view.count} {view.count===1?'opération fournie':'opérations fournies'}</p>
    {view.days.map(day=><section key={day.date} className="wallet-journal-day">
      <h3><time dateTime={day.date}>{formatWalletDate(day.date+'T00:00:00Z')}</time></h3>
      <ul className="wallet-journal-list">{day.rows.map(row=><TransactionRow key={row.key} row={row}/>)}</ul>
    </section>)}
    <p>Montants en FCFA · Heure d’Abidjan. Seules les opérations confirmées sont signées.</p>
  </>
}
function TransactionEmptyState({state}: {state:keyof typeof states}) {
  const [title,description]=states[state]
  return <div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>{title}</h3><p>{description}</p></div></div>
}
export default function WalletTransactions({state=defaultState}: {state?:WalletDataState}={}) {
  const view=presentTransactions(state)
  return <section className="wallet-journal" aria-labelledby="wallet-transactions-title" data-testid="wallet-journal" data-state={view.state}>
    <h2 id="wallet-transactions-title">Transactions</h2>
    <p>L’historique de tes mouvements financiers.</p>
    {'days' in view?<TransactionList view={view}/>:<TransactionEmptyState state={view.state}/>}
  </section>
}
