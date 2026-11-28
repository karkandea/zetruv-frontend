import MerchandiseCard, { MerchandiseCardSkeletons } from './MerchandiseCard'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { useEffect, useRef, useState } from 'react'
import { assets } from '../data/assets'

export default function Merchandise({ items = [], loading = false }) {
  const copy = useStorefrontCopy()
  const viewportRef = useRef(null)
  const [edges, setEdges] = useState({ previous: false, next: false })
  const displayItems = items.filter((item) => item?.slug && item?.id)

  useEffect(() => {
    const viewport = viewportRef.current
    const update = () => {
      const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth)
      const left = Math.min(max, Math.max(0, viewport.scrollLeft))
      const previous = left > 1
      const next = max - left > 1
      setEdges(old => old.previous === previous && old.next === next ? old : { previous, next })
    }
    const observer = new ResizeObserver(update)
    observer.observe(viewport)
    for (const card of viewport.children) observer.observe(card)
    viewport.addEventListener('scroll', update, { passive: true })
    update()
    return () => { observer.disconnect(); viewport.removeEventListener('scroll', update) }
  }, [loading, displayItems.length])

  function slide(direction) {
    const viewport = viewportRef.current
    const [first, second] = viewport.children
    if (!second) return
    const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth)
    const next = viewport.scrollLeft + direction * (second.offsetLeft - first.offsetLeft)
    viewport.scrollTo({ left: Math.min(max, Math.max(0, next)) })
  }

  return (
    <section className="merchandise" id="merch" aria-labelledby="merchandise-title">
      <span className="merchandise__arc merchandise__arc--left" aria-hidden="true" />
      <span className="merchandise__arc merchandise__arc--right" aria-hidden="true" />

      <div className="merchandise__header">
        <div>
          <h2 id="merchandise-title">{copy.merchandise}</h2>
        </div>
        <a className="merchandise__view-all" href="/merchandise">{copy.viewAll}</a>
      </div>

      <div className="merchandise__panel">
        {(edges.previous || edges.next) && <button
          className="carousel-arrow carousel-arrow--left merchandise__arrow merchandise__arrow--left"
          type="button"
          aria-label={copy.previousMerchandise}
          disabled={!edges.previous}
          onClick={() => slide(-1)}
        >
          <img src={assets.expandLeft} alt="" />
        </button>}

        <div className="merchandise__viewport" ref={viewportRef}>
          {loading ? <MerchandiseCardSkeletons count={5} /> : displayItems.map((product) => (
            <MerchandiseCard key={product.id} product={product} />
          ))}
          {!loading && displayItems.length === 0 && <p role="status">{copy.thereIsNoMerchandiseInTheCatalog}</p>}
        </div>

        {(edges.previous || edges.next) && <button
          className="carousel-arrow carousel-arrow--right merchandise__arrow merchandise__arrow--right"
          type="button"
          aria-label={copy.nextMerchandise}
          disabled={!edges.next}
          onClick={() => slide(1)}
        >
          <img src={assets.expandLeft} alt="" />
        </button>}
      </div>
    </section>
  )
}
