import { useEffect, useState } from 'react'

export default function ResponsiveArtwork({ desktop, mobile, fallback, breakpoint = 700, requireMobile = false, ...props }) {
  const [stage, setStage] = useState(0)
  useEffect(() => setStage(0), [desktop, mobile, fallback])
  const primary = desktop || mobile || fallback
  const blank = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
  return <picture style={{display:'contents'}}>
    {(requireMobile || (stage === 0 && mobile)) && <source media={`(max-width: ${breakpoint}px)`} srcSet={stage === 0 && mobile ? mobile : blank} />}
    <img {...props} src={stage >= 2 ? fallback || primary : primary} onError={() => setStage(old => Math.min(old + 1, 2))} />
  </picture>
}
