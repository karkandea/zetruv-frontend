import { useEffect, useState } from 'react'

export default function ResponsiveArtwork({ desktop, mobile, fallback, breakpoint = 700, ...props }) {
  const [stage, setStage] = useState(0)
  useEffect(() => setStage(0), [desktop, mobile, fallback])
  const primary = desktop || mobile || fallback
  return <picture style={{display:'contents'}}>
    {stage === 0 && mobile && <source media={`(max-width: ${breakpoint}px)`} srcSet={mobile} />}
    <img {...props} src={stage >= 2 ? fallback || primary : primary} onError={() => setStage(old => Math.min(old + 1, 2))} />
  </picture>
}
