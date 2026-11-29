import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import './admin-interaction.css'

let listener = null
let pending = null
const dirtyForms = new Set()
let approvedNavigation = false
const DirtyScope = createContext(null)
export function AdminDirtyScope({registry,children}) { return <DirtyScope.Provider value={registry}>{children}</DirtyScope.Provider> }

export function confirmAdmin(message, options = {}) {
  if (!listener || pending) return Promise.resolve(false)
  return new Promise(resolve => {
    pending = { message, title: options.title || 'Konfirmasi tindakan', confirmLabel: options.confirmLabel || 'Lanjutkan', destructive: options.destructive ?? true, resolve }
    listener(pending)
  })
}
export function discardAdminChanges(message = 'Perubahan yang belum disimpan akan hilang.') {
  return confirmAdmin(message, { title:'Tinggalkan perubahan?', confirmLabel:'Buang perubahan' })
}
export function approveAdminNavigation() { approvedNavigation = true }
export function useAdminDirty(dirty) {
  const key = useRef(Symbol('dirty form'))
  const scope=useContext(DirtyScope)
  useLayoutEffect(() => {
    const id = key.current
    if (dirty) { dirtyForms.add(id);scope?.add(id) }
    return () => {dirtyForms.delete(id);scope?.delete(id)}
  }, [dirty,scope])
  return key.current
}
export function hasAdminDirty(except) { return [...dirtyForms].some(id=>id!==except) }
export function useAdminDraft(value) {
  const [baseline,setBaseline]=useState(()=>JSON.stringify(value))
  const dirty=JSON.stringify(value)!==baseline
  useAdminDirty(dirty)
  return {dirty, markSaved:()=>setBaseline(JSON.stringify(value)), cancel:async(action)=>{if(!dirty||await discardAdminChanges())await action()}}
}
export function AdminInteraction({ children }) {
  const [request,setRequest] = useState(null)
  const [feedback,setFeedback]=useState(null)
  useEffect(()=>{const handler=e=>setFeedback({...e.detail,stamp:Date.now()});window.addEventListener("zetruv:admin-feedback",handler);return()=>window.removeEventListener("zetruv:admin-feedback",handler)},[])
  useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(null),5000);return()=>clearTimeout(timer)},[feedback])
  const dialog = useRef(null)
  const previousFocus = useRef(null)
  const allowedHash = useRef(window.location.hash)
  const navigating = useRef(false)
  const finish = result => {
    const current = pending
    pending = null
    if(dialog.current?.open) dialog.current.close()
    setRequest(null)
    current?.resolve(result)
    if(previousFocus.current?.isConnected) previousFocus.current.focus()
  }
  useLayoutEffect(() => {
    listener = value => { previousFocus.current=document.activeElement;setRequest(value) }
    const unload = event => { if(hasAdminDirty()) {event.preventDefault();event.returnValue=''} }
    const hash = event => {
      const next = window.location.hash
      if (approvedNavigation) {approvedNavigation=false;allowedHash.current=next;return}
      if (next===allowedHash.current) return
      if (!hasAdminDirty()) {allowedHash.current=next;return}
      event.stopImmediatePropagation()
      history.replaceState(history.state,'',location.pathname+location.search+allowedHash.current)
      if(navigating.current) return
      navigating.current=true
      discardAdminChanges().then(ok=>{
        navigating.current=false
        if(ok){approveAdminNavigation();window.location.hash=next}
      })
    }
    window.addEventListener('beforeunload',unload)
    window.addEventListener('hashchange',hash,true)
    return () => {
      listener=null
      pending?.resolve(false);pending=null
      window.removeEventListener('beforeunload',unload)
      window.removeEventListener('hashchange',hash,true)
    }
  },[])
  useEffect(()=>{if(request&&!dialog.current?.open)dialog.current?.showModal()},[request])
  return <>{children}{feedback&&<div className={"admin-feedback admin-feedback--"+feedback.tone} role={feedback.tone==="error"?"alert":"status"}><span>{feedback.message}</span><button type="button" aria-label="Tutup notifikasi" onClick={()=>setFeedback(null)}>×</button></div>}<dialog ref={dialog} className="admin-confirm-dialog" aria-labelledby="admin-confirm-title" aria-describedby="admin-confirm-description" onCancel={event=>{event.preventDefault();finish(false)}}>
    {request&&<><h2 id="admin-confirm-title">{request.title}</h2><p id="admin-confirm-description">{request.message}</p>
    <div className="admin-confirm-actions"><button type="button" className="admin-button admin-button--ghost" autoFocus onClick={()=>finish(false)}>Batal</button><button type="button" className={request.destructive?'admin-button admin-confirm-danger':'admin-button admin-button--primary'} onClick={()=>finish(true)}>{request.confirmLabel}</button></div></>}
  </dialog></>
}
export function AdminListState({loading,error,onRetry,empty,title='Belum ada data',description='Data akan muncul di sini setelah tersedia.',children}) {
  if(loading)return <div className="admin-list-state" role="status" aria-label="Memuat data"><span>Memuat data…</span>{[1,2,3].map(i=><div key={i} className="admin-skeleton-row"/>)}</div>
  if(error)return <div className="admin-list-state" role="alert"><strong>Gagal memuat data</strong><p>{error}</p>{onRetry&&<button type="button" className="admin-button admin-button--ghost" onClick={onRetry}>Coba lagi</button>}</div>
  if(empty)return <div className="admin-list-state"><strong>{title}</strong><p>{description}</p></div>
  return children
}
