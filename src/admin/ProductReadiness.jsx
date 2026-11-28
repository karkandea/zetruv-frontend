import { AlertCircle, CheckCircle2, Info, RefreshCw } from 'lucide-react'
import './product-readiness.css'
export default function ProductReadiness({ data, loading, error, onRetry, onNavigate, active }) {
  if (loading) return <section className="catalog-form-card"><h2>Kesiapan Produk</h2><p role="status">Memeriksa konfigurasi produk…</p></section>
  if (error || !data) return <section className="catalog-form-card"><h2>Kesiapan Produk</h2><p role="alert">{error || 'Status kesiapan belum tersedia.'}</p><button type="button" className="admin-button admin-button--ghost" onClick={onRetry}><RefreshCw size={15}/> Coba lagi</button></section>
  const checks = data.checks || []
  const blockers = checks.filter(c => c.blocking), passed = blockers.filter(c => c.passed).length
  return <section className="catalog-form-card readiness-card">
    <header><h2>Kesiapan Produk</h2><span className={data.canPublish ? 'readiness-good' : 'readiness-warning'}>{data.canPublish ? 'Siap ditayangkan' : 'Belum siap'}</span></header>
    <p className="catalog-muted">{passed} dari {blockers.length} syarat wajib terpenuhi. {active && !data.canPublish ? 'Produk sudah aktif; perbaiki kendala tanpa mengubah status secara otomatis.' : 'Selesaikan syarat wajib sebelum mengaktifkan produk.'}</p>
    <progress value={passed} max={Math.max(blockers.length,1)} aria-label="Kesiapan produk"/>
    <div className="readiness-checklist">{checks.map(c => <div key={c.key} className="readiness-row">
      {c.passed ? <CheckCircle2 size={20} className="readiness-good"/> : c.blocking ? <AlertCircle size={20} className="readiness-warning"/> : <Info size={20}/>}
      <div><strong>{c.label}</strong><small>{c.message}</small></div>
      {!c.passed && <button type="button" className="readiness-link" onClick={()=>onNavigate(c.tab)}>{c.blocking ? 'Perbaiki' : 'Lengkapi'}</button>}
    </div>)}</div>
    <button type="button" className="admin-button admin-button--ghost" onClick={onRetry}><RefreshCw size={15}/> Periksa ulang</button>
  </section>
}
