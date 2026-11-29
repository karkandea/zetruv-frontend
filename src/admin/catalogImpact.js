import { cmsRequest } from './api'
import { confirmAdmin } from './AdminInteraction'
export async function confirmCatalogImpact(kind,id,name) {
  const impact=await cmsRequest('/catalog/'+kind+'/'+id+'/deactivation-impact')
  if(!['productCount','activeProductCount','activeVariantCount','openOrderCount','paidOpenOrderCount'].every(key=>Number.isSafeInteger(impact?.[key])&&impact[key]>=0)) throw new Error('Dampak perubahan belum tersedia. Coba lagi.')
  const lines=[`Produk terkait: ${impact.productCount} (${impact.activeProductCount} aktif).`,`Varian aktif: ${impact.activeVariantCount}.`,`Pesanan aktif terkait: ${impact.openOrderCount} (${impact.paidOpenOrderCount} sudah dibayar).`]
  return confirmAdmin(lines.join('\n')+'\n\nIni adalah kondisi saat pemeriksaan. Riwayat transaksi tetap tersimpan. Pesanan yang sedang berjalan tidak otomatis dibatalkan.',{title:'Nonaktifkan '+name+'?',confirmLabel:'Nonaktifkan'})
}
