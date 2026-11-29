import { Gamepad2, ArrowRight, RefreshCw } from 'lucide-react'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import '../styles/account-empty-state.css'

export default function GameAccountEmptyState({ error = false, onRetry }) {
  const copy = useStorefrontCopy()
  return <div className="homepage-accounts__empty account-catalog-empty" role={error ? 'alert' : 'status'}>
    <span className="account-catalog-empty__icon" aria-hidden="true">{error ? <RefreshCw size={24}/> : <Gamepad2 size={28}/>}</span>
    <div className="account-catalog-empty__copy">
      <strong>{error ? copy.accountCatalogLoadError : copy.accountCatalogEmptyTitle}</strong>
      <p>{error ? copy.accountCatalogRetryHint : copy.accountCatalogEmptyHint}</p>
    </div>
    {error ? <button type="button" onClick={onRetry}>{copy.tryAgain}</button> : <a href="/search">{copy.browseProducts}<ArrowRight size={16} aria-hidden="true"/></a>}
  </div>
}
