import { useEffect, useState } from 'react'
import { customerPhotos as defaultCustomerPhotos } from '../../content/customerPhotos'

function useVisibleCount() {
  const [count, setCount] = useState(3)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const apply = () => setCount(query.matches ? 5 : 3)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])
  return count
}

export function CustomerMoments({ photos }: { photos?: string[] }) {
  const gallery = (photos?.length ? photos : defaultCustomerPhotos).filter(Boolean)
  const visible = useVisibleCount()
  const [start, setStart] = useState(0)
  const total = gallery.length
  const shown = total
    ? Array.from({ length: Math.min(visible, total) }, (_, index) => gallery[(start + index) % total])
    : []
  const move = (direction: number) => setStart((current) => (total ? (current + direction + total) % total : 0))

  if (!total) {
    return <p className="mt-4 text-sm text-muted">Add customer photos in the homepage editor.</p>
  }

  return (
    <div className="mt-4 flex items-center gap-2">
      <button type="button" aria-label="Previous photos" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-lg text-brand-dark transition-colors hover:border-brand hover:bg-brand hover:text-white" onClick={(event) => { event.stopPropagation(); move(-1) }}>
        <span aria-hidden="true">‹</span>
      </button>
      <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 lg:grid-cols-5 lg:gap-3">
        {shown.map((src, index) => (
          <img
            key={`${src}-${start}-${index}`}
            src={src}
            alt="Happy customer at Mayan Gadget"
            width={750}
            height={1002}
            loading={index < 3 ? 'eager' : 'lazy'}
            className="aspect-[3/4] w-full rounded-lg border border-line bg-white object-cover object-center"
          />
        ))}
      </div>
      <button type="button" aria-label="Next photos" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-lg text-brand-dark transition-colors hover:border-brand hover:bg-brand hover:text-white" onClick={(event) => { event.stopPropagation(); move(1) }}>
        <span aria-hidden="true">›</span>
      </button>
    </div>
  )
}

export function FiveStars() {
  return (
    <p className="mt-2 flex gap-0.5 text-[#E0A100]" aria-label="5 out of 5 stars">
      {Array.from({ length: 5 }, (_, index) => (
        <svg key={index} viewBox="0 0 20 20" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M10 1.6 12.4 6.8l5.7.5-4.3 3.7 1.3 5.5L10 14.2 4.9 16.5l1.3-5.5L1.9 7.3l5.7-.5L10 1.6Z" />
        </svg>
      ))}
    </p>
  )
}