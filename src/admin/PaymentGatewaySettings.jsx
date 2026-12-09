import { useEffect, useState } from 'react'
import { cmsRequest } from './api'
import { apiRequest } from '../api/httpClient'
import './payment-gateway-settings.css'

const providerName = value => ({midtrans:'Midtrans',xendit:'Xendit',mock:'Mock / Demo'}[String(value || '').toLowerCase()] || value || 'Belum dikonfigurasi')

export default function PaymentGatewaySettings({ revision }) {
  const [state, setState] = useState({ loading:true })
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setState({loading:true})
    Promise.all([
      cmsRequest('/payments/readiness', {cache:'no-store',signal:controller.signal}),
      apiRequest('/checkout/payment-options', {cache:'no-store',signal:controller.signal}),
    ]).then(([gateway,checkout]) => {
      if (!controller.signal.aborted) {
        if (!Array.isArray(gateway?.configuredMethods) || !Array.isArray(checkout?.availableMethods) ||
            typeof checkout.isSandbox !== 'boolean' || typeof checkout.canAcceptLivePayments !== 'boolean') {
          setState({error:true});return
        }
        setState({gateway,checkout})
      }
    }).catch(() => { if(!controller.signal.aborted) setState({error:true}) })
    return () => controller.abort()
  }, [revision,refresh])
  const {gateway,checkout,loading,error}=state
  const ready = checkout?.canAcceptLivePayments === true && checkout.availableMethods.length > 0
  const env = checkout?.isSandbox === true ? 'Sandbox / Uji coba' :
    ready && checkout?.isSandbox === false ? 'Non-sandbox' : 'Belum terverifikasi'
  return <section className="pg-settings" aria-label="Payment gateway settings">
    <div className="pg-heading"><div><h2>Payment Gateway</h2><p>Konfigurasi dan kesiapan pembayaran berdasarkan data server.</p></div>
      <button className="admin-button admin-button--ghost" type="button" disabled={loading} onClick={()=>setRefresh(v=>v+1)}>Refresh status</button>
    </div>
    {loading ? <p role="status">Memeriksa payment gateway…</p> : error ?
      <p className="pg-alert" role="alert">Status gateway belum dapat diverifikasi. Jangan menganggap pembayaran aktif. Coba refresh.</p> :
      <>
        <div className="pg-summary">
          <div><small>Provider</small><strong>{providerName(gateway.provider)}</strong></div>
          <div><small>Environment</small><strong>{env}</strong></div>
          <div><small>Checkout</small><strong>{ready ? checkout.isSandbox ? 'Siap untuk uji coba' : 'Channel tersedia' : 'Belum tersedia'}</strong></div>
          <div><small>Channel tersedia</small><strong>{ready ? checkout.availableMethods.length : 0}</strong></div>
        </div>
        {checkout.isSandbox && <p className="pg-alert">Sandbox — pembayaran simulasi, bukan transaksi uang aktual.</p>}
        <h3>Channel checkout yang tersedia</h3>
        <p className="pg-help">Daftar ini berasal dari API checkout, bukan logo atau nama metode pembayaran.</p>
        {ready ? <div className="pg-table"><table><thead><tr><th>Metode</th><th>Kode</th><th>Biaya checkout</th></tr></thead><tbody>{checkout.availableMethods.map(m=><tr key={m.code}><td>{m.name}</td><td>{m.code}</td><td>{m.paymentFee == null ? 'Belum dikutip' : new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:2}).format(m.paymentFee)}</td></tr>)}</tbody></table></div> : <p role="status">Tidak ada channel yang siap digunakan.</p>}
        <h3>Konfigurasi metode di CMS</h3>
        <p className="pg-help">Gunakan bagian Payment methods di bawah untuk mengubah status atau logo. MIDTRANS_SNAP adalah kontrol utama Midtrans; channel individual mengikuti provider. Mengaktifkan logo tidak otomatis mengaktifkan channel.</p>
        <div className="pg-table"><table><thead><tr><th>Metode</th><th>Status CMS</th><th>Gateway</th></tr></thead><tbody>{gateway.configuredMethods.map(m=><tr key={m.id}><td>{m.name}<small>{m.code}</small></td><td>{m.cmsEnabled ? 'Aktif' : 'Nonaktif'}</td><td>{m.operational ? (m.code==='MIDTRANS_SNAP' ? 'Master gateway tersedia' : 'Didukung gateway') : (m.reason || 'Tidak tersedia')}</td></tr>)}</tbody></table></div>
        <p className="pg-help">API key, environment dan webhook diatur di konfigurasi server. Tidak ada kredensial yang disimpan atau ditampilkan di CMS.</p>
      </>}
  </section>
}
