/** R23.05 — Header only; financial controls are introduced in their own lots. */
export default function WalletHeader({children}:{children?:React.ReactNode}={}) {
  return (
    <header className="wallet-header">
      <div className="wallet-header-copy">
        <h1>Portefeuille</h1>
        <p>Ton centre financier Looga.</p>
      </div>
      {children}
    </header>
  )
}
