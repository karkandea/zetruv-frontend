export function mergeProviderDrafts(fresh, old, baseline, savedGameId=null, savedVariantId=null) {
        const result=structuredClone(fresh)
        for(const [id,current] of Object.entries(old)){
          if(!result[id]||!baseline[id])continue
          if(id!==savedGameId||savedVariantId){
            for(const key of ['providerCode','nicknameCheckEnabled','mappingActive'])
              if(current[key]!==baseline[id][key])result[id][key]=current[key]
          }
          for(const [vid,sku] of Object.entries(current.skus||{})){
            if(vid===savedVariantId||!result[id].skus[vid]||!baseline[id].skus[vid])continue
            for(const key of ['providerSku','mappingActive'])
              if(sku[key]!==baseline[id].skus[vid][key])result[id].skus[vid][key]=sku[key]
          }
        }
        return result
}
