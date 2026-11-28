export function fieldError(value, rule) {
  if (!rule) return ''
  const text = String(value ?? '')
  const trimmed = text.trim()
  if (rule.required && !trimmed) return 'Wajib diisi.'
  if (!trimmed) return ''
  if (rule.minLength != null && trimmed.length < rule.minLength) return `Minimal ${rule.minLength} karakter.`
  if (rule.maxLength != null && text.length > rule.maxLength) return `Maksimal ${rule.maxLength} karakter.`
  if (rule.pattern && !new RegExp(rule.pattern).test(trimmed)) return rule.patternMessage || 'Format tidak sesuai.'
  if (rule.options) {
    const options = [...new Set(trimmed.split(/[,\n]/).map(x => x.trim()).filter(Boolean))]
    if (!options.length) return 'Masukkan setidaknya satu pilihan.'
    if (options.length > (rule.maxOptions || 50) || options.some(x => x.length > 100)) return `Maksimal ${rule.maxOptions || 50} pilihan, masing-masing 100 karakter.`
  }
  if (rule.number) {
    const n = Number(trimmed)
    if (!Number.isFinite(n) || (rule.integer && !Number.isSafeInteger(n))) return rule.integer ? 'Masukkan bilangan bulat yang valid.' : 'Masukkan angka yang valid.'
    if (rule.min != null && n < rule.min) return `Minimal ${rule.min}.`
    if (rule.max != null && n > rule.max) return `Maksimal ${rule.max}.`
  }
  return ''
}
export function fieldHint(rule) {
  if (!rule) return ''
  if (rule.maxLength != null) return `${rule.required ? 'Minimal ' + (rule.minLength ?? 1) : 'Opsional, minimal 0'} – maksimal ${rule.maxLength} karakter.`
  if (rule.number) return `${rule.required ? 'Wajib diisi' : 'Opsional'}${rule.integer ? ', bilangan bulat' : ''}${rule.min != null ? ', minimal ' + rule.min : ''}${rule.max != null ? ', maksimal ' + rule.max : ''}.`
  return rule.required ? 'Wajib diisi.' : ''
}
export function normalizeAdminError(error) {
  const status = error?.status
  const raw = String(error?.message || error || '')
  const original = error?.details || {}
  if (status === 401) return 'Sesi login berakhir. Masuk kembali untuk melanjutkan.'
  if (status === 403) return 'Anda tidak memiliki izin untuk tindakan ini.'
  if (status === 429) return 'Terlalu banyak permintaan. Coba lagi beberapa saat.'
  if (status >= 500) return 'Server sedang bermasalah. Periksa kembali status perubahan sebelum mencoba lagi.'
  if (error?.name === 'TypeError' || /failed to fetch|networkerror|load failed/i.test(raw)) return 'Koneksi terputus. Periksa apakah perubahan sudah tersimpan sebelum mencoba lagi.'
  if (error?.name === 'AbortError') return 'Permintaan dibatalkan. Periksa status perubahan sebelum mencoba lagi.'
  if (original.errors && typeof original.errors === 'object') {
    const key = Object.keys(original.errors)[0]?.split('.').pop()
    const label = ({Name:'Nama',Title:'Judul',Description:'Deskripsi',ShortDescription:'Deskripsi singkat',Excerpt:'Ringkasan',Content:'Konten',Sku:'SKU',Label:'Label',Slug:'Slug',Url:'URL',Publisher:'Penerbit',MaxLength:'Batas panjang'})[key] || key
    return label ? `${label}: nilai tidak valid. Periksa batas dan format isian.` : 'Periksa kembali isian yang belum valid.'
  }
  if (status === 404) return 'Data tidak ditemukan atau sudah dihapus. Muat ulang halaman.'
  if (status === 409 && /duplicate|already exists|conflict/i.test(raw)) return 'Data sudah digunakan atau berubah. Periksa kembali sebelum menyimpan.'
  if (/^Request failed with status|^<!doctype|^<html/i.test(raw)) return 'Permintaan gagal. Periksa kembali data dan coba lagi.'
  return raw || 'Permintaan gagal. Coba lagi.'
}
