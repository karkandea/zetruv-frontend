import { AdminListState, hasAdminDirty, confirmAdmin, discardAdminChanges, useAdminDirty, approveAdminNavigation } from './AdminInteraction'
import { AdminForm, AdminField } from './AdminForm'
import { useEffect, useRef, useState } from 'react'
import { cmsRequest } from './api'
import { toLocalDatetime, toVoucherPayload, validateVoucherForm } from './discountVoucherForm'
import './discount-vouchers.css'

const KINDS = ['TopUpGame', 'TopUpLogin', 'GameVoucher', 'Joki', 'Merchandise', 'GameAccount', 'GameItem']
const rupiah = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0))
const when = value => value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short',timeZone:'Asia/Jakarta' }).format(new Date(value)) : '—'
const discountLabel = (type, value) => type === 'Percentage' ? value + '%' : rupiah(value)
const rowState = row => !row.isActive ? 'Disabled' : new Date(row.startsAt) > new Date() ? 'Scheduled' : new Date(row.endsAt) <= new Date() ? 'Expired' : 'Active'
function initialForm(item) {
  const now = new Date()
  const end = new Date(now.getTime() + 7 * 86400_000)
  return {
    code: item?.code || '', type: item?.type || 'Fixed',
    value: item?.value ?? '', maximumDiscount: item?.maximumDiscount ?? '',
    minimumSpend: item?.minimumSpend ?? 0, applicableKind: item?.applicableKind || '',
    maxUses: item?.maxUses ?? '', maxUsesPerCustomer: item?.maxUsesPerCustomer ?? '',
    startsAt: toLocalDatetime(item?.startsAt || now),
    endsAt: toLocalDatetime(item?.endsAt || end),
    isActive: item?.isActive ?? true,
  }
}
function VoucherEditor({ item, busy, error, onSave, onCancel }) {
  const [form, setForm] = useState(() => initialForm(item))
  const initial = useRef(form)
  useAdminDirty(JSON.stringify(form)!==JSON.stringify(initial.current))
  const set = (field, value) => setForm(old => ({ ...old, [field]: value }))
  const locked = Boolean(item?.hasClaims || item?.usedCount)
  function submit(event) {
    event.preventDefault()
    const invalid = validateVoucherForm(form)
    if (invalid) return onSave(null, ({ "Code must be 4–32 characters (A–Z, 0–9, - or _).":"Kode voucher harus 4–32 karakter.", "End date must be later than start date.":"Tanggal berakhir harus setelah tanggal mulai.", "Percentage cannot exceed 100%.":"Diskon tidak boleh lebih dari 100%." })[invalid] || "Periksa kembali aturan diskon dan batas penggunaan.")
    return onSave(toVoucherPayload(form))
  }
  return <AdminForm className="admin-form-grid" onSubmit={submit}>
    {error && <div className="admin-error" role="alert">{error}<button className="admin-button admin-button--ghost" onClick={load}>Coba lagi</button></div>}
    {locked && <p className="voucher-lock-info">This code has existing claims. To change its discount rules, disable it and create a new code.</p>}
    <AdminField label="Kode voucher" rule={{required:true,minLength:4,maxLength:32,pattern:"^[A-Z0-9_-]{4,32}$",patternMessage:"Gunakan A–Z, 0–9, tanda hubung, atau underscore."}}><input maxLength={32} required disabled={busy || locked} value={form.code} onChange={e => set('code', e.target.value.toUpperCase())} placeholder="WELCOME10" /></AdminField>
    <label className="admin-field"><span>Discount type</span><select disabled={busy || locked} value={form.type} onChange={e => set('type', e.target.value)}><option value="Fixed">Fixed amount (IDR)</option><option value="Percentage">Percentage (%)</option></select></label>
    <AdminField label={form.type === 'Percentage' ? 'Diskon (%)' : 'Diskon (Rp)'} rule={{required:true,number:true,integer:form.type!=='Percentage',min:form.type==='Percentage'?0.01:1,max:form.type==='Percentage'?100:undefined}}><input type="number" required min="0.01" max={form.type === 'Percentage' ? 100 : undefined} step={form.type === 'Percentage' ? '0.01' : '1'} disabled={busy || locked} value={form.value} onChange={e => set('value', e.target.value)} /></AdminField>
    {form.type === 'Percentage' && <AdminField label="Maksimum diskon (Rp)" rule={{number:true,integer:true,min:1}}><input type="number" min="1" step="1" disabled={busy || locked} value={form.maximumDiscount} onChange={e => set('maximumDiscount', e.target.value)} /></AdminField>}
    <AdminField label="Minimum belanja (Rp)" rule={{required:true,number:true,integer:true,min:0}}><input type="number" required min="0" step="1" disabled={busy || locked} value={form.minimumSpend} onChange={e => set('minimumSpend', e.target.value)} /></AdminField>
    <label className="admin-field"><span>Eligible product kind</span><select disabled={busy || locked} value={form.applicableKind} onChange={e => set('applicableKind', e.target.value)}><option value="">All product kinds</option>{KINDS.map(kind => <option value={kind} key={kind}>{kind}</option>)}</select></label>
    <AdminField label="Batas penggunaan total" rule={{number:true,integer:true,min:1}}><input type="number" min="1" step="1" disabled={busy} value={form.maxUses} onChange={e => set('maxUses', e.target.value)} placeholder="Unlimited" /></AdminField>
    <AdminField label="Batas per pembeli" rule={{number:true,integer:true,min:1}}><input type="number" min="1" step="1" disabled={busy || locked} value={form.maxUsesPerCustomer} onChange={e => set('maxUsesPerCustomer', e.target.value)} placeholder="Unlimited" /></AdminField>
    <label className="admin-field"><span>Mulai (WIB)</span><input type="datetime-local" required disabled={busy} value={form.startsAt} onChange={e => set('startsAt', e.target.value)} /></label>
    <label className="admin-field"><span>Berakhir (WIB)</span><input type="datetime-local" required disabled={busy} value={form.endsAt} onChange={e => set('endsAt', e.target.value)} /></label>
    <label className="admin-field admin-field--wide"><span>Publishing</span><span className="voucher-status-choice"><input type="checkbox" checked={form.isActive} disabled={busy} onChange={e => set('isActive', e.target.checked)} /> Active within scheduled period</span></label>
    <div className="admin-form-actions"><button type="button" disabled={busy} className="admin-button admin-button--ghost" onClick={onCancel}>Cancel</button><button disabled={busy} className="admin-button admin-button--primary" type="submit">{busy ? 'Saving…' : item ? 'Save voucher' : 'Create voucher'}</button></div>
  </AdminForm>
}
export default function DiscountVouchersPage() {
  const [items, setItems] = useState([])
  const [editing, setEditing] = useState(undefined)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  async function closeEditor(){if(busy)return;if(hasAdminDirty()&&!await discardAdminChanges())return;setEditing(undefined)}
  async function load() {
    setLoading(true);setError('');
    try { setItems(await cmsRequest('/discount-vouchers')); setError('') }
    catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  async function save(payload, validationError) {
    if (validationError) return setFormError(validationError)
    setBusy(true); setFormError('')
    try {
      await cmsRequest(editing ? '/discount-vouchers/' + editing.id : '/discount-vouchers', { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) })
      setEditing(undefined); setNotice('Voucher saved. Customer preview and checkout use these rules.')
      await load()
    } catch (err) { setFormError(err.message) }
    finally { setBusy(false) }
  }
  async function disable(item) {
    if (!await confirmAdmin('Nonaktifkan voucher ' + item.code + '? Diskon pada pesanan lama tetap tersimpan.')) return
    setBusy(true); setError('')
    try {
      await cmsRequest('/discount-vouchers/' + item.id, { method: 'DELETE' })
      setNotice(item.code + ' disabled.'); await load()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <div className="admin-page">
    <header className="admin-page-header"><div><small>COMMERCE · CUSTOMER CHECKOUT</small><h1>Discount vouchers</h1><p>Configure checkout codes. The backend enforces eligibility, usage limits, and actual order discount.</p></div><button type="button" className="admin-button admin-button--primary" onClick={() => { setEditing(null); setFormError('') }}>+ New voucher</button></header>
    {error && <div className="admin-error" role="alert">{error}<button className="admin-button admin-button--ghost" onClick={load}>Coba lagi</button></div>}
    {notice && <div className="admin-notice" role="status">{notice}</div>}
    <section className="admin-panel"><header><div><h2>Voucher campaigns</h2><p>{items.length} codes · unpaid cancellation releases reserved claims</p></div></header>
      {loading ? <AdminListState loading/> : items.length === 0 ? <AdminListState error={error} onRetry={load} empty title="Belum ada voucher" description="Tambahkan kode diskon pertama."/> :
        <div className="admin-table-wrap"><table><thead><tr><th>Code</th><th>Discount</th><th>Eligibility</th><th>Period</th><th>Claims</th><th>Status</th><th /></tr></thead>
          <tbody>{items.map(item => <tr key={item.id}>
            <td><strong>{item.code}</strong><small>{item.type}</small></td>
            <td><strong>{discountLabel(item.type, item.value)}</strong><small>Min {rupiah(item.minimumSpend)}{item.maximumDiscount != null ? ' · cap ' + rupiah(item.maximumDiscount) : ''}</small></td>
            <td>{item.applicableKind || 'All products'}<small>{item.maxUsesPerCustomer == null ? 'No per-customer cap' : item.maxUsesPerCustomer + ' / customer'}</small></td>
            <td>{when(item.startsAt)}<small>Until {when(item.endsAt)}</small></td>
            <td><strong>{item.usedCount} / {item.maxUses ?? '∞'}</strong><small>Claimed orders</small></td>
            <td><span className={'admin-pill admin-pill--' + rowState(item).toLowerCase()}>{rowState(item)}</span></td>
            <td><div className="admin-row-actions"><button type="button" className="admin-button admin-button--ghost" disabled={busy} onClick={() => { setEditing(item); setFormError('') }}>Edit</button>{item.isActive && <button type="button" className="admin-button admin-button--danger" disabled={busy} onClick={() => disable(item)}>Disable</button>}</div></td>
          </tr>)}</tbody></table></div>}
    </section>
    {editing !== undefined && <div className="admin-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy) void closeEditor() }}><div className="admin-modal admin-modal--wide"><header><h2>{editing ? 'Edit voucher · ' + editing.code : 'New discount voucher'}</h2><button type="button" disabled={busy} aria-label="Close" onClick={closeEditor}>×</button></header><div className="admin-modal-body"><VoucherEditor key={editing?.id || 'new'} item={editing} busy={busy} error={formError} onSave={save} onCancel={closeEditor} /></div></div></div>}
  </div>
}
