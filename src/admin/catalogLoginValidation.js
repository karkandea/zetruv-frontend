export const CATALOG_LIMITS = { productName: 80, shortDescription: 160, description: 2000, variantName: 60, sku: 100, groupName: 80, price: 9999999999999999 }
const text = value => String(value ?? '').trim()
const empty = value => value == null || String(value).trim() === ''
const whole = value => !empty(value) && /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value))
export function productCatalogErrors(form, categories, games) {
  const errors = {}
  if (text(form.name).length < 2) errors.name = 'Nama produk minimal 2 karakter.'
  else if (text(form.name).length > CATALOG_LIMITS.productName) errors.name = 'Nama produk maksimal 80 karakter.'
  else if (!/[a-z0-9]/i.test(text(form.name))) errors.name = 'Nama produk harus mengandung huruf atau angka Latin untuk alamat produk.'
  if (!categories.some(x => x.id === form.categoryId && x.kind === form.kind)) errors.categoryId = 'Pilih kategori yang sesuai dengan jenis produk.'
  if ((['TopUpLogin','GameAccount','GameItem'].includes(form.kind) || form.gameId) && !games.some(x => x.id === form.gameId)) errors.gameId = 'Pilih game terkait.'
  if (form.kind === 'TopUpLogin' && text(form.shortDescription).length < 10) errors.shortDescription = 'Deskripsi singkat minimal 10 karakter.'
  else if (text(form.shortDescription).length > CATALOG_LIMITS.shortDescription) errors.shortDescription = 'Deskripsi singkat maksimal 160 karakter.'
  if (text(form.description).length > CATALOG_LIMITS.description) errors.description = 'Detail produk maksimal 2.000 karakter.'
  return errors
}
export function variantCatalogErrors(form, siblings = [], id, kind = 'TopUpLogin') {
  const errors = {}
  if (text(form.name).length < 2 || text(form.name).length > CATALOG_LIMITS.variantName) errors.name = 'Nama varian harus 2–60 karakter.'
  if (!/^[A-Z0-9][A-Z0-9_-]{1,99}$/i.test(text(form.sku))) errors.sku = 'SKU harus 2–100 karakter: huruf, angka, tanda hubung, atau underscore.'
  else if (siblings.some(x => x.id !== id && text(x.sku).toUpperCase() === text(form.sku).toUpperCase())) errors.sku = 'SKU ini sudah digunakan.'
  if (text(form.groupName).length > CATALOG_LIMITS.groupName) errors.groupName = 'Kelompok paket maksimal 80 karakter.'
  if (!whole(form.price) || (kind === 'TopUpLogin' ? Number(form.price) <= 0 : Number(form.price) < 0)) errors.price = kind === 'TopUpLogin' ? 'Masukkan harga jual rupiah berupa bilangan bulat lebih dari 0.' : 'Masukkan harga jual rupiah berupa bilangan bulat minimal 0.'
  if (!empty(form.compareAtPrice) && (!whole(form.compareAtPrice) || (kind === 'TopUpLogin' ? Number(form.compareAtPrice) <= Number(form.price) : Number(form.compareAtPrice) < Number(form.price)))) errors.compareAtPrice = kind === 'TopUpLogin' ? 'Harga coret harus berupa rupiah bulat dan lebih tinggi dari harga jual.' : 'Harga coret harus berupa rupiah bulat dan tidak lebih rendah dari harga jual.'
  if (!['GameVoucher','GameAccount'].includes(kind) && !empty(form.stockQuantity) && (!whole(form.stockQuantity) || Number(form.stockQuantity) > 2147483647)) errors.stockQuantity = 'Stok harus bilangan bulat 0–2.147.483.647, atau kosong untuk tanpa batas.'
  if (kind === 'Merchandise' && !empty(form.weightGrams) && (!whole(form.weightGrams) || Number(form.weightGrams) > 2147483647)) errors.weightGrams = 'Berat harus bilangan bulat 0–2.147.483.647 gram.'
  if (kind === 'Joki') {
    if (text(form.rankFrom).length > 80 || (!text(form.rankFrom) && text(form.rankTo))) errors.rankFrom = 'Isi rank awal (maksimal 80 karakter) bersama target rank.'
    if (text(form.rankTo).length > 80 || (!text(form.rankTo) && text(form.rankFrom))) errors.rankTo = 'Isi target rank (maksimal 80 karakter) bersama rank awal.'
  }
  return errors
}
export const productLoginErrors = productCatalogErrors
export const variantLoginErrors = variantCatalogErrors
export function catalogServerField(message) {
  if (/sku/i.test(message)) return 'sku'
  if (/slug|nama produk/i.test(message)) return 'name'
  if (/category|kategori/i.test(message)) return 'categoryId'
  if (/select a game|game does not exist|pilih game/i.test(message)) return 'gameId'
  if (/compare-at|harga coret/i.test(message)) return 'compareAtPrice'
  if (/harga jual/i.test(message)) return 'price'
  if (/kelompok paket|groupname/i.test(message)) return 'groupName'
  if (/weight|berat/i.test(message)) return 'weightGrams'
  if (/rank awal|rankfrom/i.test(message)) return 'rankFrom'
  if (/target rank|rankto/i.test(message)) return 'rankTo'
  if (/stock|stok/i.test(message)) return 'stockQuantity'
  if (/deskripsi singkat/i.test(message)) return 'shortDescription'
  if (/detail produk/i.test(message)) return 'description'
  if (/nama varian/i.test(message)) return 'name'
  return null
}
