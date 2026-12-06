import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CustomerMoments, FiveStars } from './CustomerMoments'
import { StoreChrome } from './StoreChrome'
import { DeviceArt } from '../../components/DeviceArt'
import { formatMoney } from '../../domain/commerce'
import { placeholderPhonePhoto } from './phonePhotos'
import type { DeviceKind, Product, SectionBlock } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'
import { StoreNav } from './StoreNav'
import { StoreSearch } from './StoreSearch'

function headline(title: string) {
  const words = title.trim().split(/\s+/)
  if (words.length < 2) return title
  const last = words.pop()
  return (
    <>
      {words.join(' ')} <span className="text-brand">{last}</span>
    </>
  )
}

/** Hero “Shop now” and legacy #featured-products anchors → full collections listing. */
function normalizeShopCtaHref(href: string | undefined) {
  const trimmed = (href ?? '').trim()
  if (!trimmed || trimmed === '#featured-products') return '/collections'
  return trimmed
}

function StoreCtaLink({
  href,
  className,
  children,
  preview,
}: {
  href: string | undefined
  className: string
  children: ReactNode
  preview: boolean
}) {
  const dest = normalizeShopCtaHref(href)
  if (dest.startsWith('/') && !preview) {
    return (
      <Link to={dest} className={className} onClick={(event) => event.stopPropagation()}>
        {children}
      </Link>
    )
  }
  return (
    <a href={dest} className={className} onClick={(event) => event.stopPropagation()}>
      {children}
    </a>
  )
}

const collectionPhoto: Record<string, string> = {
  col_phones: '/collections/smartphones.webp',
  col_tablets: '/collections/tablets.webp',
  col_computers: '/collections/laptops.webp',
  col_audio: '/collections/audio.webp',
}

const categoryPhoto: Record<string, string> = {
  Smartphones: '/categories/smartphones.jpg',
  Tablets: '/categories/tablets.jpg',
  Laptops: '/categories/laptops.jpg',
  Wearables: '/categories/wearables.jpg',
  Audio: '/categories/audio.jpg',
  Accessories: '/categories/accessories.jpg',
}

const deviceFor: Record<string, DeviceKind> = {
  Smartphones: 'phone',
  Tablets: 'tablet',
  Laptops: 'laptop',
  Wearables: 'watch',
  Audio: 'audio',
  Accessories: 'accessory',
}

export function StorePage() {
  const { state } = useDemo()
  return <StorefrontPreview sections={state.sectionPublished} />
}

export function StorePageArticle() {
  const { slug } = useParams()
  const { state } = useDemo()
  const page = state.pages.find((item) => item.slug === slug)
  return (
    <StoreChrome>
      <article className="mx-auto w-full max-w-3xl px-4 py-10">
        <Link to="/" className="text-sm text-brand">Back to store</Link>
        {!page ? <h1 className="mt-4 text-2xl font-semibold">Page not found</h1> : null}
        {page && page.status !== 'published' ? (
          <>
            <h1 className="mt-4 text-3xl font-semibold">{page.title}</h1>
            <p className="mt-3 text-sm text-muted">This page is not published yet.</p>
          </>
        ) : null}
        {page && page.status === 'published' ? (
          <>
            <h1 className="mt-4 text-3xl font-semibold">{page.title}</h1>
            {page.body.split(/\n\n+/).map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="mt-4 leading-7">{paragraph}</p>
            ))}
          </>
        ) : null}
      </article>
    </StoreChrome>
  )
}

export function StorefrontPreview({
  sections,
  interactive = true,
  selectedId,
  onSelect,
}: {
  sections: SectionBlock[]
  interactive?: boolean
  selectedId?: string
  onSelect?: (id: string) => void
}) {
  const { state } = useDemo()
  const [slide, setSlide] = useState(0)
  const [filter, setFilter] = useState('All')
  const [headerSearch, setHeaderSearch] = useState('')
  const [picked, setPicked] = useState<Product | null>(null)
  const active = state.products.filter((product) => product.status === 'active')
  const categories = ['All', 'Smartphones', 'Tablets', 'Laptops', 'Wearables', 'Audio', 'Accessories']

  const visible = sections.filter((section) => section.visible)
  const ring = (id: string) => (selectedId === id ? 'ring-2 ring-brand ring-offset-2' : '')

  return (
    <div className="min-h-full bg-white text-ink">
      {visible.map((section) => {
        const select = onSelect ? () => onSelect(section.id) : undefined
        if (section.key === 'announcement') {
          return (
            <button key={section.id} type="button" onClick={select} className={`block w-full bg-brand-dark px-4 py-2 text-center text-xs text-white ${ring(section.id)}`}>
              {section.subtitle}
            </button>
          )
        }
        if (section.key === 'header') {
          const searchProps = {
            preview: Boolean(onSelect),
            query: headerSearch,
            onQueryChange: setHeaderSearch,
            onPick: (product: Product) => setHeaderSearch(product.title),
          }
          return (
            <header key={section.id} className={`border-b border-line bg-white ${ring(section.id)}`} onClick={select}>
              <div className="bg-gradient-to-r from-brand-soft via-white to-white">
                <div className="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-6 lg:px-8">
                  <img src="/brand/mayan-gadget-logo.png" alt="Mayan Gadget" className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" />
                  <div className="ml-auto flex min-w-0 items-center justify-end gap-2" onClick={(event) => event.stopPropagation()}>
                    <StoreSearch {...searchProps} align="end" />
                    {onSelect ? <span className="inline-flex h-9 shrink-0 items-center rounded-full bg-brand px-3 text-sm font-medium text-white">Cart {(state.cart ?? []).reduce((sum, line) => sum + line.quantity, 0)}</span> : <Link to="/cart" className="inline-flex h-9 shrink-0 items-center rounded-full bg-brand px-3 text-sm font-medium text-white" onClick={(event) => event.stopPropagation()}>Cart {(state.cart ?? []).reduce((sum, line) => sum + line.quantity, 0)}</Link>}
                  </div>
                </div>
              </div>
              <div onClick={(event) => event.stopPropagation()}>
                <StoreNav
                  preview={Boolean(onSelect)}
                  links={state.navigation
                    .filter((item) => item.menu === 'header' && item.visible)
                    .map((item) => ({ id: item.id, label: item.label, href: item.href, internal: item.href.startsWith('/') }))}
                />
              </div>
              <div className="flex gap-2 overflow-x-auto border-b border-line bg-white px-3 py-2 sm:px-6 lg:px-8" aria-label="iPhone generations">
                {['iPhone 18', 'iPhone 17', 'iPhone 16', 'iPhone 15', 'iPhone 14', 'iPhone 13', 'iPhone 12', 'iPhone 11', 'iPhone SE', 'iPhone X'].map((generation) => (
                  <button
                    key={generation}
                    type="button"
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${filter === generation ? 'bg-brand text-white' : 'bg-brand-soft text-brand-dark'}`}
                    onClick={(event) => { event.stopPropagation(); setFilter(filter === generation ? 'All' : generation) }}
                  >
                    {generation}
                  </button>
                ))}
              </div>
            </header>
          )
        }
        if (section.key === 'hero') {
          const current = section.slides[slide] ?? section.slides[0]
          if (!current) return null
          const copy = current.eyebrow || current.title || current.subtitle
          return (
            <section key={section.id} id="hero" className={`relative w-full overflow-hidden bg-[#e8eef6] ${ring(section.id)}`} onClick={select}>
              {!current.title ? <h1 className="sr-only">Mayan Gadget</h1> : null}
              <img src={current.image || '/brand/hero-banner-full.png'} alt="Skyro, PayJoy, Salmon, and PalmPay beside smartphones and earbuds. Visit our branches in Davao City and Digos City." width={2172} height={724} className="block h-auto w-full" />
              {current.buttonLabel && !copy ? (
                <StoreCtaLink
                  href={current.buttonHref}
                  preview={Boolean(onSelect)}
                  className="absolute left-[5%] top-[46%] inline-flex h-8 items-center rounded-md bg-brand px-3 text-xs font-semibold text-white shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-11 sm:px-5 sm:text-sm"
                >
                  {current.buttonLabel}
                </StoreCtaLink>
              ) : null}
              {copy ? (
                <div className="relative z-10 bg-[#e8eef6] px-4 py-6 sm:px-6 lg:px-12 xl:px-16">
                  <div className="w-full max-w-xl">
                    {current.eyebrow ? <p className="text-sm font-semibold text-brand sm:text-base">{current.eyebrow}</p> : null}
                    <h1 className="mt-2 text-[2rem] font-semibold leading-[1.12] tracking-tight text-brand-dark sm:text-[2.25rem] lg:text-[3.5rem] xl:text-[4rem]">{headline(current.title)}</h1>
                    <p className="mt-3 max-w-md text-sm leading-6 text-brand-dark sm:text-base">{current.subtitle}</p>
                    {current.buttonLabel ? (
                      <StoreCtaLink
                        href={current.buttonHref}
                        preview={Boolean(onSelect)}
                        className="mt-5 inline-flex h-11 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        {current.buttonLabel}
                      </StoreCtaLink>
                    ) : null}
                    {section.slides.length > 1 ? (
                      <div className="mt-4 flex gap-2">
                        {section.slides.map((item, index) => (
                          <button key={`${item.title}-${index}`} type="button" aria-label={`Show slide ${index + 1}`} aria-current={index === slide ? 'true' : undefined} className={`h-2.5 w-2.5 rounded-full ${index === slide ? 'bg-brand' : 'bg-brand-dark/25'}`} onClick={(event) => { event.stopPropagation(); setSlide(index) }} />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </section>
          )
        }
        if (section.key === 'categories') {
          return (
            <section key={section.id} className={`w-full px-4 py-6 lg:px-8 ${ring(section.id)}`} onClick={select}>
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {categories.filter((category) => category !== 'All').map((category) => {
                  const body = (
                    <>
                      <div className="h-28 overflow-hidden rounded-md bg-[#f7f9fc]">
                        <CategoryShot category={category} photos={state.settings.placeholderProductPhotos !== false} />
                      </div>
                      <span className="mt-2 block text-sm font-medium">{category}</span>
                    </>
                  )
                  return onSelect ? (
                    <button key={category} type="button" className="rounded-lg border border-line bg-white p-3 text-left hover:border-brand" onClick={(event) => { event.stopPropagation(); setFilter(category) }}>{body}</button>
                  ) : (
                    <Link key={category} to={`/collections/${category.toLowerCase()}`} className="rounded-lg border border-line bg-white p-3 text-left hover:border-brand" onClick={(event) => event.stopPropagation()}>{body}</Link>
                  )
                })}
              </div>
            </section>
          )
        }
        if (section.key === 'salePromotions') {
          const cards = (section.promotions ?? []).filter((promo) => promo.visible && promo.image)
          if (cards.length === 0) return null
          const loop = [...cards, ...cards]
          return (
            <section key={section.id} id="sale-promotions" className={`w-full overflow-hidden py-6 ${ring(section.id)}`} onClick={select}>
              <div className="px-4 lg:px-8">
                <h2 className="text-lg font-semibold">{section.title}</h2>
                <p className="text-sm text-muted">{section.subtitle}</p>
              </div>
              <div className="mt-3 overflow-hidden">
                <div className="sale-marquee flex w-max gap-4 px-4">
                  {loop.map((promo, index) => {
                    const cardClass = 'block h-[240px] w-[240px] shrink-0 overflow-hidden rounded-xl border border-line bg-white sm:h-[300px] sm:w-[300px]'
                    const image = <img src={promo.image} alt={index < cards.length ? promo.title : ''} className="h-full w-full object-cover" />
                    if (!promo.href || index >= cards.length) {
                      return <div key={`${promo.id}-${index}`} className={cardClass} aria-hidden={index >= cards.length ? true : undefined}>{image}</div>
                    }
                    return <a key={`${promo.id}-${index}`} href={promo.href} className={cardClass} onClick={(event) => event.stopPropagation()}>{image}</a>
                  })}
                </div>
              </div>
            </section>
          )
        }
        if (section.key === 'featuredCollections') {
          const collections = state.collections.filter((collection) => section.collectionIds.includes(collection.id) && collection.published)
          return (
            <section key={section.id} id="featured-collections" className={`w-full px-4 py-6 lg:px-8 ${ring(section.id)}`} onClick={select}>
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <p className="text-sm text-muted">{section.subtitle}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {collections.map((collection) => {
                  const body = (
                    <>
                      {collectionPhoto[collection.id] ? <img src={collectionPhoto[collection.id]} alt="" className="block h-auto w-full" /> : <div className="h-24" style={{ background: collection.tint }} />}
                      <span className="block px-3 py-2 text-sm font-medium">{collection.title}</span>
                    </>
                  )
                  return onSelect ? (
                    <button key={collection.id} type="button" className="overflow-hidden rounded-lg border border-line bg-white text-left" onClick={(event) => { event.stopPropagation(); setFilter(collection.title) }}>{body}</button>
                  ) : (
                    <Link key={collection.id} to={`/collections/${collection.slug}`} className="overflow-hidden rounded-lg border border-line bg-white text-left" onClick={(event) => event.stopPropagation()}>{body}</Link>
                  )
                })}
              </div>
            </section>
          )
        }
        if (section.key === 'featuredProducts' || section.key === 'latestArrivals') {
          const ids = section.productIds
          const ordered = ids.length ? ids.flatMap((id) => active.filter((product) => product.id === id)) : active
          const products = ordered.filter((product) => {
            if (headerSearch.trim()) {
              const q = headerSearch.trim().toLowerCase()
              return product.title.toLowerCase().includes(q) || product.brand.toLowerCase().includes(q) || product.category.toLowerCase().includes(q)
            }
            if (filter === 'All') return true
            const q = filter.toLowerCase()
            return product.category.toLowerCase() === q || product.title.toLowerCase().includes(q) || product.brand.toLowerCase().includes(q)
          })
          return (
            <section key={section.id} id={section.key === 'featuredProducts' ? 'featured-products' : 'latest-arrivals'} className={`w-full px-4 py-6 lg:px-8 ${ring(section.id)}`} onClick={select}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{section.title}</h2>
                  <p className="text-sm text-muted">{section.subtitle}</p>
                </div>
              </div>
              {products.length === 0 ? <p className="mt-4 text-sm text-muted">No products match that search.</p> : null}
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
                {products.map((product) => {
                  const variant = product.variants[0]
                  const body = (
                    <>
                      <div className="h-40 overflow-hidden rounded-md bg-canvas">
                        <ProductShot product={product} title={product.title} category={product.category} tint={variant?.tint ?? '#0647b8'} label={product.title} photos={state.settings.placeholderProductPhotos !== false} />
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm font-medium">{product.title}</p>
                      <p className="text-xs text-muted">{variant ? [variant.color, variant.storage].filter(Boolean).join(' · ') : ''}</p>
                      <p className="mt-1 text-sm font-semibold text-brand-dark">{variant ? formatMoney(variant.priceCentavos) : ''}</p>
                    </>
                  )
                  return onSelect ? (
                    <button key={product.id} type="button" className="rounded-lg border border-line bg-white p-3 text-left hover:border-brand" onClick={(event) => { event.stopPropagation(); if (interactive) setPicked(product) }}>{body}</button>
                  ) : (
                    <Link key={product.id} to={`/products/${product.slug}`} className="rounded-lg border border-line bg-white p-3 text-left hover:border-brand" onClick={(event) => event.stopPropagation()}>{body}</Link>
                  )
                })}
              </div>
            </section>
          )
        }
        if (section.key === 'promo') {
          return (
            <section key={section.id} className={`w-full px-4 py-6 lg:px-8 ${ring(section.id)}`} onClick={select}>
              <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
                <div className="rounded-xl px-6 py-8 text-white" style={{ background: section.tint || '#081f69' }}>
                  <h2 className="text-2xl font-semibold">{section.title}</h2>
                  <p className="mt-2 max-w-xl text-sm text-white/80">{section.subtitle}</p>
                  {section.buttonLabel ? <a href={section.buttonHref} className="mt-4 inline-flex h-10 items-center rounded-md bg-white px-3 text-sm font-medium text-brand-dark">{section.buttonLabel}</a> : null}
                </div>
                <div className="grid content-center rounded-xl border border-line bg-canvas p-6">
                  <p className="text-sm font-semibold">Manual payment options</p>
                  <p className="mt-1 text-sm text-muted">Cash on delivery, bank transfer, and e-wallet instructions can be confirmed by the store. Cards are not charged online.</p>
                </div>
              </div>
            </section>
          )
        }
        if (section.key === 'feedback') {
          return (
            <section key={section.id} className={`w-full bg-canvas px-4 py-8 lg:px-8 ${ring(section.id)}`} onClick={select}>
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <p className="text-sm text-muted">{section.subtitle}</p>
              <FiveStars />
              <CustomerMoments photos={section.photos} />
            </section>
          )
        }
        if (section.key === 'blog') {
          const posts = state.posts.filter((post) => post.status === 'published')
          return (
            <section key={section.id} id="journal" className={`w-full px-4 py-8 lg:px-8 ${ring(section.id)}`} onClick={select}>
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <p className="text-sm text-muted">{section.subtitle}</p>
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {posts.map((post) => (
                  <article key={post.id} className="rounded-lg border border-line p-4">
                    <h3 className="font-semibold">{post.title}</h3>
                    <p className="mt-1 text-sm text-muted">{post.excerpt}</p>
                  </article>
                ))}
              </div>
            </section>
          )
        }
        return (
          <footer key={section.id} id="store-footer" className={`w-full px-4 py-10 text-white lg:px-8 ${ring(section.id)}`} style={{ background: '#081f69' }} onClick={select}>
            <div className="grid gap-6 md:grid-cols-4">
              <div>
                <p className="font-semibold">{section.title}</p>
                <p className="mt-2 text-sm text-white/75">{section.subtitle}</p>
              </div>
              <div>
                <p className="text-sm font-semibold">Visit</p>
                {state.navigation.filter((item) => item.menu === 'footer' && item.visible).map((item) => (
                  <p key={item.id} className="mt-1 text-sm text-white/80">{item.label}</p>
                ))}
              </div>
              <div>
                {state.pages.some((page) => page.policy && page.status === 'published') ? <p className="text-sm font-semibold">Policies</p> : null}
                {state.pages.filter((page) => page.policy && page.status === 'published').map((page) => (
                  <Link key={page.id} to={`/pages/${page.slug}`} className="mt-1 block text-sm text-white/80 hover:text-white" onClick={(event) => event.stopPropagation()}>
                    {page.title}
                  </Link>
                ))}
              </div>
              <div>
                <p className="text-sm font-semibold">Contact</p>
                <p className="mt-1 text-sm text-white/80">{state.settings.phone}</p>
                <p className="text-sm text-white/80">{state.settings.email}</p>
              </div>
            </div>
            <div className="mt-8 border-t border-white/20 pt-6">
              <p className="text-sm font-semibold">Branches</p>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(state.settings.branches ?? []).map((branch) => (
                  <li key={branch.id}>
                    <p className="text-sm font-medium">{branch.name}</p>
                    <p className="text-sm text-white/75">{branch.address}</p>
                  </li>
                ))}
              </ul>
            </div>
          </footer>
        )
      })}
      {picked ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-ink/40 p-4 sm:place-items-center" onMouseDown={() => setPicked(null)}>
          <div className="w-full max-w-lg rounded-lg bg-white p-4" role="dialog" aria-modal="true" aria-label={picked.title} onMouseDown={(event) => event.stopPropagation()}>
            <div className="h-56 overflow-hidden rounded-md bg-canvas">
              <ProductShot product={picked} title={picked.title} category={picked.category} tint={picked.variants[0]?.tint ?? '#0647b8'} label={picked.title} photos={state.settings.placeholderProductPhotos !== false} />
            </div>
            <h2 className="mt-3 text-lg font-semibold">{picked.title}</h2>
            <p className="mt-1 text-sm text-muted">{picked.description}</p>
            <ul className="mt-3 grid gap-1 text-sm">
              {picked.variants.map((variant) => (
                <li key={variant.id} className="flex justify-between gap-3 border-b border-line py-1">
                  <span>{[variant.color, variant.storage, variant.ram, variant.model].filter(Boolean).join(' · ')}</span>
                  <span>{formatMoney(variant.priceCentavos)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">Open the product page to add this item to the cart.</p>
            <button type="button" className="mt-3 h-9 rounded-md bg-brand px-3 text-sm text-white" onClick={() => setPicked(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function CategoryShot({ category, photos }: { category: string; photos: boolean }) {
  const src = photos ? categoryPhoto[category] : null
  if (src) return <img src={src} alt="" className="h-full w-full object-contain" />
  return <DeviceArt kind={deviceFor[category] ?? 'phone'} tint="#0647b8" label={category} />
}

function ProductShot({ product, title, category, tint, label, photos }: { product?: { image?: string; title: string }; title: string; category: string; tint: string; label: string; photos: boolean }) {
  if (product?.image) return <img src={product.image} alt={label} className="h-full w-full object-contain" />
  const src = photos ? placeholderPhonePhoto(title) : null
  if (src) return <img src={src} alt={label} className="h-full w-full object-contain" />
  return <DeviceArt kind={deviceFor[category] ?? 'phone'} tint={tint} label={label} />
}

export function usePreviewProducts() {
  const { state } = useDemo()
  return useMemo(() => state.products.filter((product) => product.status === 'active'), [state.products])
}
