import { useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, ImageOff, UploadCloud } from 'lucide-react'
import { cmsRequest } from './api'
import { IMAGE_PROFILES, imagePlacement } from './imageProfiles'
import './image-upload.css'

const MAX_BYTES = 3 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

export async function discardCatalogAssets(assets, keepUrl = '') {
  await Promise.allSettled(assets.filter((item) => !(Array.isArray(keepUrl) ? keepUrl : [keepUrl]).includes(item.url))
    .map((item) => cmsRequest(`/media/${item.id}`, { method: 'DELETE' })))
}

export default function CatalogImageField({ title, value, onChange, onUploaded, onValidityChange, compact = false, uploadPath = '/media/catalog', profile = 'thumbnail', optional = false }) {
  const fileRef = useRef(null)
  const spec = IMAGE_PROFILES[profile] || IMAGE_PROFILES.thumbnail
  const [draft, setDraft] = useState(null)
  const [position, setPosition] = useState({ x: 50, y: 50 })
  const [dimensions, setDimensions] = useState(null)
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url) }, [draft])
  const aspect = `${spec.width} / ${spec.height}`

  const [supported, setSupported] = useState(false)
  const [checking, setChecking] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState('')
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    let current = true
    cmsRequest(uploadPath === '/media/banner' ? '/media/banner/capabilities' : '/media/catalog/capabilities').then((result) => {
      if (current) setSupported(Boolean(result?.enabled))
    }).catch(() => { if (current) setSupported(false) })
      .finally(() => { if (current) setChecking(false) })
    return () => { current = false }
  }, [])
  useEffect(() => { setImageFailed(false); setDimensions(null); onValidityChange?.(!value) }, [value])

  async function choose(file) {
    if (!file || uploading || !supported) return
    setError(''); setDetail('')
    if (!TYPES.includes(file.type)) { setError('Gunakan gambar JPG, PNG, atau WebP.'); return }
    if (file.size > MAX_BYTES) { setError('Gambar terlalu besar. Maksimal 3 MB. Pilih gambar lain.'); return }
    const url = URL.createObjectURL(file)
    try {
      const image = new window.Image()
      image.src = url
      await image.decode()
      const w = image.naturalWidth, h = image.naturalHeight
      if (w < 16 || h < 16 || w > 4096 || h > 4096 || w * h > 8388608) throw Error('Dimensi gambar tidak didukung. Maksimal 4096 px dan 8 megapiksel.')
      if (w < spec.width / 2 || h < spec.height / 2) throw Error(`Resolusi terlalu kecil. Gunakan minimal ${spec.width / 2} × ${spec.height / 2} px; ideal ${spec.width} × ${spec.height} px.`)
      setDraft({ url, image, name: file.name, width: w, height: h })
      setPosition({ x: 50, y: 50 })
      onValidityChange?.(false)
    } catch (cause) { URL.revokeObjectURL(url); setError(cause.message || 'Gambar tidak dapat dibaca.') }
    finally { if (fileRef.current) fileRef.current.value = '' }
  }
  async function upload() {
    if (!draft || uploading) return
    setUploading(true); setError('')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = spec.width; canvas.height = spec.height
      const ctx = canvas.getContext('2d')
      const rect = imagePlacement(draft.width, draft.height, spec.width, spec.height, spec.fit, position.x, position.y)
      ctx.drawImage(draft.image, rect.x, rect.y, rect.w, rect.h)
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .9))
      if (!blob || blob.size > MAX_BYTES) throw Error('Hasil crop terlalu besar. Pilih gambar lain.')
      const body = new FormData()
      body.append('profile', profile)
      body.append('file', blob, draft.name.replace(/\.[^.]+$/, '') + '.webp')
      const asset = await cmsRequest(uploadPath, { method: 'POST', body })
      onUploaded?.(asset); onChange(asset.url)
      setDraft(null)
      setDetail(`${spec.width} × ${spec.height} px · ${(asset.sizeBytes / 1024).toFixed(0)} KB setelah optimasi`)
    } catch (cause) { setError(cause.message || 'Gambar gagal diunggah. Coba lagi.') }
    finally { setUploading(false) }
  }
  function cancelCrop() { setDraft(null); onValidityChange?.(!value || !imageFailed) }
  return <div className={`catalog-image-field${compact ? ' catalog-image-field--compact' : ''}`}>
    <h3>{title}</h3><p className="catalog-media-spec">{spec.width} × {spec.height} px · {spec.fit === 'contain' ? 'Ikon utuh / tanpa crop' : 'Crop sesuai rasio'} · {spec.label}</p>
    {value && !imageFailed && <div className="catalog-image-preview media-profile-preview" style={{aspectRatio:aspect}}><img style={{objectFit:spec.fit}} src={value} alt={title} onLoad={event => { setDimensions([event.currentTarget.naturalWidth,event.currentTarget.naturalHeight]); if (!draft) onValidityChange?.(true) }} onError={() => { setImageFailed(true); onValidityChange?.(false) }} /></div>}
    {value && imageFailed && <p className="catalog-inline-error"><ImageOff size={16} /> Gambar tidak dapat dimuat. Unggah gambar pengganti.</p>}
    {value && dimensions && <p className="catalog-media-spec">File saat ini: {dimensions.join(' × ')} px</p>}
    {optional && value && <button type="button" disabled={uploading} className="admin-button admin-button--ghost" onClick={() => { setDraft(null); onChange(''); onValidityChange?.(true) }}>Hapus gambar</button>}
    {draft && <div className="media-crop-editor">
      <div className="media-profile-preview" style={{aspectRatio:aspect}}><img src={draft.url} alt="Pratinjau crop" style={{objectFit:spec.fit,objectPosition:`${position.x}% ${position.y}%`}} /></div>
      <p className="catalog-media-spec">Sumber {draft.width} × {draft.height} px → {spec.width} × {spec.height} px. {draft.width < spec.width || draft.height < spec.height ? 'Resolusi di bawah ideal; gambar dapat terlihat kurang tajam.' : ''}</p>
      {spec.fit === 'cover' && <><label>Posisi horizontal <input type="range" min="0" max="100" value={position.x} onChange={e=>setPosition(p=>({...p,x:Number(e.target.value)}))} /></label><label>Posisi vertikal <input type="range" min="0" max="100" value={position.y} onChange={e=>setPosition(p=>({...p,y:Number(e.target.value)}))} /></label></>}
      <div className="media-crop-actions"><button type="button" className="admin-button admin-button--ghost" disabled={uploading} onClick={cancelCrop}>Batal crop</button><button type="button" className="admin-button admin-button--primary" disabled={uploading} onClick={upload}>{uploading ? 'Mengunggah…' : 'Terapkan & unggah'}</button></div>
    </div>}
    {checking ? <p className="catalog-muted">Memeriksa penyimpanan gambar…</p> : supported
      ? <div className="catalog-image-drop" onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); choose(event.dataTransfer.files?.[0]) }}>
        <UploadCloud size={24} /><span>{uploading ? 'Mengunggah dan mengoptimasi…' : 'Pilih atau seret gambar ke sini'}</span>
        <small>JPG, PNG, WebP · Maksimal 3 MB</small>
        <button type="button" className="admin-button admin-button--ghost" disabled={uploading} onClick={() => fileRef.current?.click()}>{value ? 'Ganti Gambar' : 'Pilih Gambar'}</button>
        <input ref={fileRef} type="file" accept={TYPES.join(',')} hidden onChange={(event) => choose(event.target.files?.[0])} />
      </div> : <div className="catalog-image-unavailable"><AlertCircle size={17} /> Unggah gambar belum tersedia di backend. Gambar lama tetap disimpan.</div>}
    {error && <p role="alert" className="catalog-inline-error"><AlertCircle size={15} /> {error}</p>}
    {detail && <p role="status" className="catalog-inline-success"><CheckCircle2 size={15} /> {detail}</p>}
  </div>
}
