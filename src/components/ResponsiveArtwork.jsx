import { useEffect, useState } from 'react'

export default function ResponsiveArtwork({ desktop, mobile, fallback, breakpoint = 700, ...props }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [desktop, mobile, fallback])
  return <picture style={{display:'contents'}}>
    {!failed && mobile && <source media={`(max-width: ${breakpoint}px)`} srcSet={mobile} />}
    <img {...props} src={failed ? fallback || desktop : desktop || mobile || fallback} onError={() => setFailed(true)} />
  </picture>
}
