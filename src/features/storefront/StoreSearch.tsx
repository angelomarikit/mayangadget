import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { formatMoney } from '../../domain/commerce'
import type { Product } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'

const placeholder = 'Search iPhone X to iPhone 18 Pro Max'

export function StoreSearch({
  preview = false,
  query: controlledQuery,
  onQueryChange,
  onPick,
  className = '',
  align = 'start',
}: {
  preview?: boolean
  query?: string
  onQueryChange?: (value: string) => void
  onPick?: (product: Product) => void
  className?: string
  align?: 'start' | 'end'
}) {
  const { state } = useDemo()
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const [innerQuery, setInnerQuery] = useState('')
  const [open, setOpen] = useState(false)
  const query = controlledQuery ?? innerQuery
  const setQuery = (value: string) => {
    if (onQueryChange) onQueryChange(value)
    else setInnerQuery(value)
  }

  const active = useMemo(() => state.products.filter((product) => product.status === 'active'), [state.products])

  const recommendations = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matched = q
      ? active.filter(
          (product) =>
            product.title.toLowerCase().includes(q)
            || product.brand.toLowerCase().includes(q)
            || product.category.toLowerCase().includes(q),
        )
      : active.slice(0, 6)
    return matched.slice(0, 8)
  }, [active, query])

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [])

  const openDropdown = () => setOpen(true)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    openDropdown()
    const term = query.trim()
    if (preview) return
    navigate(term ? `/collections?q=${encodeURIComponent(term)}` : '/collections')
    setOpen(false)
  }

  const pick = (product: Product) => {
    setQuery(product.title)
    setOpen(false)
    if (preview) {
      onPick?.(product)
      return
    }
    navigate(`/products/${product.slug}`)
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <form className="flex max-w-[14rem] items-center gap-1.5 sm:max-w-xs lg:max-w-sm" onSubmit={submit}>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search the catalog</span>
          <input
            value={query}
            placeholder={placeholder}
            className="h-9 w-full rounded-full border border-line bg-white px-3 text-sm shadow-sm outline-none focus:border-brand"
            onChange={(event) => {
              setQuery(event.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onClick={(event) => event.stopPropagation()}
          />
        </label>
        <button
          type="button"
          className="inline-flex h-9 shrink-0 items-center rounded-full bg-brand px-3 text-sm font-medium text-white hover:bg-brand-dark"
          onClick={(event) => {
            event.stopPropagation()
            openDropdown()
            if (!preview && query.trim()) {
              navigate(`/collections?q=${encodeURIComponent(query.trim())}`)
              setOpen(false)
            }
          }}
        >
          Search
        </button>
      </form>
      {open && recommendations.length > 0 ? (
        <div
          className={`absolute top-full z-50 mt-1.5 w-[min(100vw-2rem,20rem)] overflow-hidden rounded-lg border border-line bg-white shadow-lg sm:w-80 ${align === 'end' ? 'right-0' : 'left-0'}`}
          onClick={(event) => event.stopPropagation()}
        >
          <p className="border-b border-line px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
            {query.trim() ? 'Results' : 'Suggestions'}
          </p>
          <ul className="max-h-72 overflow-auto py-1">
            {recommendations.map((product) => {
              const variant = product.variants.find((item) => item.available) ?? product.variants[0]
              const row = (
                <>
                  <span className="block truncate text-sm font-medium">{product.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {product.brand}
                    {variant ? ` · ${formatMoney(variant.priceCentavos)}` : ''}
                  </span>
                </>
              )
              return (
                <li key={product.id}>
                  {preview ? (
                    <button type="button" className="block w-full px-3 py-2 text-left hover:bg-canvas" onClick={() => pick(product)}>
                      {row}
                    </button>
                  ) : (
                    <Link to={`/products/${product.slug}`} className="block px-3 py-2 hover:bg-canvas" onClick={() => setOpen(false)}>
                      {row}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
          {!preview && query.trim() ? (
            <button
              type="button"
              className="block w-full border-t border-line px-3 py-2 text-left text-sm font-medium text-brand hover:bg-canvas"
              onClick={() => {
                navigate(`/collections?q=${encodeURIComponent(query.trim())}`)
                setOpen(false)
              }}
            >
              View all results for “{query.trim()}”
            </button>
          ) : null}
        </div>
      ) : null}
      {open && recommendations.length === 0 && query.trim() ? (
        <div className={`absolute top-full z-50 mt-1.5 w-[min(100vw-2rem,20rem)] rounded-lg border border-line bg-white px-3 py-3 text-sm text-muted shadow-lg sm:w-80 ${align === 'end' ? 'right-0' : 'left-0'}`}>
          No products match that search yet.
        </div>
      ) : null}
    </div>
  )
}