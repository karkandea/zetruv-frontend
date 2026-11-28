export const IMAGE_PROFILES = {
  variant: { width: 256, height: 256, fit: 'contain', label: 'Ikon paket dan rank' },
  category: { width: 256, height: 256, fit: 'contain', label: 'Ikon kategori' },
  game: { width: 512, height: 512, fit: 'cover', label: 'Logo game' },
  thumbnail: { width: 512, height: 512, fit: 'cover', label: 'Thumbnail katalog' },
  desktop: { width: 1920, height: 480, fit: 'cover', label: 'Background detail desktop' },
  mobile: { width: 1080, height: 600, fit: 'cover', label: 'Background detail mobile' },
  bannerDesktop: { width: 2400, height: 600, fit: 'cover', label: 'Banner desktop' },
  bannerMobile: { width: 1080, height: 1080, fit: 'cover', label: 'Banner mobile' },
  accountGallery: { width: 1200, height: 900, fit: 'cover', label: 'Galeri akun game' },
  merchandise: { width: 1200, height: 1200, fit: 'contain', label: 'Foto merchandise' },
  article: { width: 1280, height: 720, fit: 'cover', label: 'Thumbnail artikel' },
  social: { width: 128, height: 128, fit: 'contain', label: 'Ikon media sosial' },
  payment: { width: 320, height: 160, fit: 'contain', label: 'Logo pembayaran' },
  brand: { width: 640, height: 240, fit: 'contain', label: 'Logo toko (raster)' },
}
export function imagePlacement(sw, sh, tw, th, fit, x = 50, y = 50) {
  const scale = fit === 'contain' ? Math.min(tw / sw, th / sh) : Math.max(tw / sw, th / sh)
  const w = sw * scale, h = sh * scale
  return { x: (tw - w) * x / 100, y: (th - h) * y / 100, w, h }
}
