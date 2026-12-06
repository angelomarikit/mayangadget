import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DeviceArt } from '../../components/DeviceArt'
import { storeBranches } from '../../content/branches'
import { useDemo } from '../../demo/DemoProvider'
import { findVariant, formatMoney, quoteDraft, quoteStorefront, variantLabel } from '../../domain/commerce'
import type { Address, DeliveryMethod, PaymentMethod, Product } from '../../domain/types'
import { shippingZones, suggestZone, type ShippingZone } from '../../domain/shipping'
import { readImageFile } from '../../lib/readImage'
import { collectionCover } from '../../content/collectionCovers'
import { placeholderPhonePhoto } from './phonePhotos'
import { StoreChrome } from './StoreChrome'

function shot(product: Product) {
  if (product.image) return <img src={product.image} alt="" className="h-full w-full object-contain" />
  const src = placeholderPhonePhoto(product.title)
  if (src) return <img src={src} alt="" className="h-full w-full object-contain" />
  return <DeviceArt kind="phone" tint={product.variants[0]?.tint ?? '#0647b8'} label="" />
}

function priceOf(product: Product) {
  const amounts = product.variants.filter((variant) => variant.available).map((variant) => variant.priceCentavos)
  return amounts.length ? Math.min(...amounts) : null
}

export function CollectionIndexPage() {
  const { state } = useDemo()
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim().toLowerCase()
  const collections = state.collections.filter((collection) => collection.published)
  const matches = state.products.filter((product) => {
    if (product.status !== 'active' || !query) return false
    return product.title.toLowerCase().includes(query) || product.brand.toLowerCase().includes(query) || product.category.toLowerCase().includes(query)
  })
  return (
    <StoreChrome>
      <div className="px-4 py-8 lg:px-8">
        <h1 className="text-2xl font-semibold sm:text-3xl">{query ? `Results for “${params.get('q')}”` : 'Collections'}</h1>
        <p className="mt-2 text-sm text-muted">Smartphones, tablets, laptops, audio, wearables, and accessories.</p>
        {query ? (
          matches.length === 0 ? <p className="mt-6 text-sm text-muted">No active products match that search.</p> : (
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {matches.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 xl:grid-cols-6">
            {collections.map((collection, index) => {
              const cover = collectionCover(collection)
              return (
                <Link key={collection.id} to={`/collections/${collection.slug}`} className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white">
                  <span className="block overflow-hidden bg-canvas">
                    {cover ? (
                      <img
                        src={cover}
                        alt=""
                        width={819}
                        height={1024}
                        loading={index < 2 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="aspect-[4/5] w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : <span className="block aspect-[4/5]" style={{ background: collection.tint }} />}
                  </span>
                  <span className="flex items-start gap-2 px-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">{collection.title}</span>
                      <span className="mt-1 block text-sm text-muted">{collection.description}</span>
                    </span>
                    <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true">
                      <path d="M7 4.5 12.5 10 7 15.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </StoreChrome>
  )
}

export function CollectionDetailPage() {
  const { slug } = useParams()
  const { state } = useDemo()
  const [sort, setSort] = useState('title')
  const collection = state.collections.find((item) => item.slug === slug && item.published)
  const products = useMemo(() => {
    if (!collection) return []
    const rows = collection.productIds.flatMap((id) => state.products.filter((product) => product.id === id && product.status === 'active'))
    return [...rows].sort((a, b) => {
      if (sort === 'price') return (priceOf(a) ?? 0) - (priceOf(b) ?? 0)
      if (sort === 'price-desc') return (priceOf(b) ?? 0) - (priceOf(a) ?? 0)
      return a.title.localeCompare(b.title)
    })
  }, [collection, state.products, sort])
  return (
    <StoreChrome>
      <div className="px-4 py-8 lg:px-8">
        <Link to="/collections" className="text-sm text-brand">All collections</Link>
        {!collection ? <h1 className="mt-4 text-2xl font-semibold">Collection not found</h1> : (
          <>
            <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">{collection.title}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">{collection.description}</p>
            <div className="mt-5 flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">{products.length} {products.length === 1 ? 'product' : 'products'}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Sort">
                {([
                  ['title', 'Name'],
                  ['price', 'Price: low to high'],
                  ['price-desc', 'Price: high to low'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={sort === value}
                    className={`h-10 rounded-full px-4 text-sm font-medium transition-colors ${sort === value ? 'bg-brand text-white' : 'bg-white text-ink ring-1 ring-line hover:bg-brand-soft hover:text-brand-dark'}`}
                    onClick={() => setSort(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {products.length === 0 ? <p className="mt-6 text-sm text-muted">No active products are in this collection.</p> : (
              <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {products.map((product) => <ProductCard key={product.id} product={product} />)}
              </div>
            )}
          </>
        )}
      </div>
    </StoreChrome>
  )
}

function ProductCard({ product }: { product: Product }) {
  const variant = product.variants.find((item) => item.available) ?? product.variants[0]
  const price = priceOf(product)
  return (
    <Link to={`/products/${product.slug}`} className="rounded-lg border border-line bg-white p-3">
      <div className="h-40 overflow-hidden rounded-md bg-canvas">{shot(product)}</div>
      <p className="mt-2 line-clamp-2 text-sm font-medium">{product.title}</p>
      <p className="text-xs text-muted">{variant ? variantLabel(variant) : ''}</p>
      <p className="mt-1 text-sm font-semibold text-brand-dark">{price !== null ? formatMoney(price) : ''}</p>
    </Link>
  )
}

const primaryButton = 'inline-flex h-12 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-muted'
const secondaryButton = 'inline-flex h-12 items-center justify-center rounded-md border border-brand-dark bg-white px-5 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-dark hover:text-white disabled:cursor-not-allowed disabled:border-line disabled:bg-white disabled:text-muted disabled:hover:bg-white'
const fieldClass = 'mt-1 h-10 w-full rounded-md border border-line bg-white px-3 text-sm transition-colors hover:border-brand focus:border-brand focus:outline-none'

export function ProductDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { state, api } = useDemo()
  const product = state.products.find((item) => item.slug === slug && item.status === 'active')
  const available = product?.variants.filter((variant) => variant.available) ?? []
  const [variantId, setVariantId] = useState(available[0]?.id ?? '')
  const variant = available.find((item) => item.id === variantId) ?? available[0]
  const [quantity, setQuantity] = useState(1)
  const collections = product ? state.collections.filter((collection) => collection.published && product.collectionIds.includes(collection.id)) : []
  const putInCart = () => {
    if (!variant) return null
    const current = state.cart.find((line) => line.variantId === variant.id)?.quantity ?? 0
    return api.setCartQuantity(variant.id, current + quantity, 'online_store')
  }
  const maxQty = variant?.trackInventory ? variant.stockQty : 99
  return (
    <StoreChrome>
      <div className="bg-canvas px-4 py-6 lg:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl">
          <Link to="/collections" className="text-sm text-brand transition-colors hover:text-brand-dark">Back to collections</Link>
          {!product || !variant ? <h1 className="mt-4 text-2xl font-semibold">Product not found</h1> : (
            <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-line bg-white">
                <div className="flex min-h-80 items-center justify-center bg-canvas p-6 sm:min-h-[32rem]">{shot(product)}</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-5 sm:p-8">
                <p className="text-sm text-muted">{product.brand} · {product.category}</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{product.title}</h1>
                <p className="mt-4 text-3xl font-semibold text-brand-dark">{formatMoney(variant.priceCentavos)}</p>
                <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{product.description}</p>
                <fieldset className="mt-6">
                  <legend className="text-sm font-medium">Variant</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {available.map((item) => (
                      <button key={item.id} type="button" className={`min-h-11 rounded-full border px-4 text-sm transition-colors hover:border-brand ${item.id === variant.id ? 'border-brand bg-brand-soft text-brand-dark' : 'border-line bg-white'}`} onClick={() => setVariantId(item.id)}>
                        {variantLabel(item)}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <p className="mt-4 text-sm">{variant.trackInventory ? `${variant.stockQty} on hand` : 'Inventory is not tracked'} · {variant.available ? 'Available' : 'Unavailable'}</p>
                <div className="mt-4">
                  <p className="text-sm font-medium">Quantity</p>
                  <div className="mt-1.5 inline-flex h-12 items-center rounded-md border border-line bg-white">
                    <button type="button" className="h-12 w-11 text-lg transition-colors hover:bg-canvas" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                    <input className="h-12 w-14 border-x border-line text-center" type="number" min={1} max={maxQty} value={quantity} aria-label="Quantity" onChange={(event) => setQuantity(Number(event.target.value))} />
                    <button type="button" className="h-12 w-11 text-lg transition-colors hover:bg-canvas" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}>+</button>
                  </div>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button type="button" className={primaryButton} onClick={() => putInCart()}>Add to cart</button>
                  <button type="button" className={secondaryButton} onClick={() => { if (putInCart()?.ok) navigate('/checkout') }}>Buy now</button>
                </div>
                {product.specs.length > 0 ? (
                  <dl className="mt-8 border-t border-line text-sm">
                    {product.specs.map((spec) => (
                      <div key={spec.label} className="grid grid-cols-2 gap-2 border-b border-line py-3">
                        <dt className="text-muted">{spec.label}</dt>
                        <dd>{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {collections.length > 0 ? (
                  <p className="mt-4 text-sm">In {collections.map((collection) => (
                    <Link key={collection.id} to={`/collections/${collection.slug}`} className="mr-3 text-brand transition-colors hover:text-brand-dark">{collection.title}</Link>
                  ))}</p>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </StoreChrome>
  )
}

export function CartPage() {
  const { state, api } = useDemo()
  const lines = state.cart.map((line) => ({ line, found: findVariant(state, line.variantId) })).filter((item) => item.found)
  const channel = state.cartChannel === 'wholesale' ? 'wholesale' : 'online_store'
  const quote = quoteStorefront(state, state.cart, 'store_pickup', 'mindanao', channel)
  return (
    <StoreChrome>
      <div className="bg-canvas px-4 py-8 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl font-semibold tracking-tight">Cart</h1>
          <p className="mt-2 text-sm text-muted">Stock is updated when the store fulfills the order.</p>
          {lines.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-line bg-white p-8 text-center">
              <p className="text-lg font-medium">Your cart is empty</p>
              <Link to="/collections" className={`${primaryButton} mt-5`}>Browse collections</Link>
            </div>
          ) : (
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <ul className="overflow-hidden rounded-2xl border border-line bg-white">
                {lines.map(({ line, found }) => (
                  <li key={line.variantId} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-b border-line p-4 last:border-b-0 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]">
                    <div className="h-24 overflow-hidden rounded-lg bg-canvas">{shot(found!.product)}</div>
                    <div className="min-w-0">
                      <Link to={`/products/${found!.product.slug}`} className="font-medium transition-colors hover:text-brand">{found!.product.title}</Link>
                      <p className="mt-1 text-sm text-muted">{variantLabel(found!.variant)}</p>
                      <p className="mt-1 text-sm">{formatMoney(quote?.lines.find((item) => item.variantId === line.variantId)?.unit ?? found!.variant.priceCentavos)}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <label className="text-sm">Qty
                          <input className="ml-2 h-11 w-16 rounded-md border border-line px-2 text-center transition-colors hover:border-brand" type="number" min={0} value={line.quantity} onChange={(event) => api.setCartQuantity(line.variantId, Number(event.target.value))} />
                        </label>
                        <button type="button" className="h-11 text-sm text-muted transition-colors hover:text-accent" onClick={() => api.setCartQuantity(line.variantId, 0)}>Remove</button>
                      </div>
                    </div>
                    <p className="hidden text-sm font-semibold sm:block">{formatMoney((quote?.lines.find((item) => item.variantId === line.variantId)?.unit ?? found!.variant.priceCentavos) * line.quantity)}</p>
                  </li>
                ))}
              </ul>
              <aside className="rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-4">
                <h2 className="text-lg font-semibold">Order summary</h2>
                <p className="mt-4 flex justify-between text-sm"><span>Subtotal</span><span className="font-semibold">{quote ? formatMoney(quote.subtotal) : ''}</span></p>
                <p className="mt-2 text-sm text-muted">{channel === 'wholesale' ? 'Dealer price. Delivery is chosen at checkout.' : 'Delivery is chosen at checkout.'}</p>
                {quote?.problem ? <p className="mt-3 text-sm text-accent">{quote.problem}</p> : null}
                <Link to="/checkout" className={`${primaryButton} mt-5 w-full`}>Checkout</Link>
                <Link to="/collections" className="mt-3 block text-center text-sm text-brand transition-colors hover:text-brand-dark">Continue shopping</Link>
              </aside>
            </div>
          )}
        </div>
      </div>
    </StoreChrome>
  )
}

const emptyAddress = (): Address => ({ name: '', email: '', phone: '', line1: '', city: '', region: '', postal: '' })

export function CheckoutPage() {
  const { state, api } = useDemo()
  const key = useRef(crypto.randomUUID())
  const [delivery, setDelivery] = useState<DeliveryMethod>('jnt')
  const [zone, setZone] = useState<ShippingZone>('mindanao')
  const [payment, setPayment] = useState<PaymentMethod>(state.settings.codEnabled ? 'cod' : 'bank_transfer')
  const [address, setAddress] = useState<Address>(emptyAddress)
  const [branchId, setBranchId] = useState(storeBranches[0]?.id ?? '')
  const [proof, setProof] = useState('')
  const [proofError, setProofError] = useState('')
  const [placed, setPlaced] = useState<string | null>(null)
  const channel = state.cartChannel === 'wholesale' ? 'wholesale' : 'online_store'
  const quote = quoteStorefront(state, state.cart, delivery, zone, channel)
  const branch = storeBranches.find((item) => item.id === branchId)
  const set = (field: keyof Address, value: string) => {
    const next = { ...address, [field]: value }
    setAddress(next)
    if (field === 'city' || field === 'region') {
      const suggested = suggestZone(next.city, next.region)
      if (suggested) setZone(suggested)
    }
  }
  const submit = () => {
    const shipping: Address = delivery === 'store_pickup'
      ? { ...address, line1: branch ? `Pickup at ${branch.name}, ${branch.address}` : '', city: branch?.address ?? '', region: '', postal: '' }
      : address
    const result = api.placeCheckout({
      lines: state.cart,
      deliveryMethod: delivery,
      paymentMethod: payment,
      shipping,
      idempotencyKey: key.current,
      shippingZone: zone,
      paymentProof: proof,
      channel,
    })
    if (result.ok) {
      const match = result.message?.match(/MG-\d+/)
      setPlaced(match?.[0] ?? 'placed')
    }
  }
  const optionClass = (selected: boolean) => `flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm transition-colors hover:border-brand ${selected ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`
  const rateFor = (method: DeliveryMethod) => {
    const priced = quoteStorefront(state, state.cart, method, zone, channel)
    return priced ? formatMoney(priced.shipping) : ''
  }
  const showTransfer = payment === 'bank_transfer' || payment === 'e_wallet'
  const summary = (
    <aside className="bg-canvas px-4 py-5 sm:px-8 lg:px-8 lg:py-8">
      <h2 className="text-sm font-medium text-muted">Order summary</h2>
      <ul className="mt-3 grid gap-3">
        {quote?.lines.map((line) => {
          const found = findVariant(state, line.variantId)
          return (
            <li key={line.variantId} className="flex items-center gap-3">
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-white">{found ? shot(found.product) : null}</span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium">{line.title}</span>
                <span className="text-muted">{line.label} · Qty {line.quantity}</span>
              </span>
              <span className="text-sm font-medium">{formatMoney(line.lineTotal)}</span>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 border-t border-line pt-3 text-sm">
        <p className="flex justify-between"><span>Subtotal</span><span>{quote ? formatMoney(quote.subtotal) : ''}</span></p>
        <p className="mt-1.5 flex justify-between"><span>Delivery</span><span>{quote ? formatMoney(quote.shipping) : ''}</span></p>
        <p className="mt-2 flex justify-between text-base font-semibold"><span>Total</span><span>{quote ? formatMoney(quote.total) : ''}</span></p>
        {quote?.problem ? <p className="mt-2 text-accent">{quote.problem}</p> : null}
      </div>
    </aside>
  )
  if (placed) {
    return (
      <StoreChrome>
        <div className="bg-canvas px-4 py-16">
          <div className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-8 text-center">
            <h1 className="text-2xl font-semibold">Order {placed}</h1>
            <p className="mt-3 text-sm leading-6 text-muted">The order is open. Payment is pending, so nothing was charged. Stock stays the same until the store fulfills it.</p>
            <Link to="/" className={`${primaryButton} mt-6`}>Back to the store</Link>
          </div>
        </div>
      </StoreChrome>
    )
  }
  return (
    <StoreChrome>
      <div className="bg-white">
        {state.cart.length === 0 ? (
          <div className="mx-auto max-w-lg px-4 py-16 text-center">
            <h1 className="text-2xl font-semibold">Checkout</h1>
            <p className="mt-3 text-sm">Your cart is empty.</p>
            <Link to="/cart" className={`${primaryButton} mt-6`}>Return to the cart</Link>
          </div>
        ) : (
          <form className="mx-auto grid max-w-6xl lg:grid-cols-[minmax(0,1fr)_24rem]" onSubmit={(event) => { event.preventDefault(); submit() }}>
            <div className="order-2 px-4 py-6 sm:px-8 lg:order-1 lg:px-10 lg:py-8">
              <Link to="/cart" className="text-sm text-brand transition-colors hover:text-brand-dark">Return to cart</Link>
              <h1 className="mt-2 text-2xl font-semibold">Checkout</h1>
              <p className="mt-1 text-sm text-muted">Choose a courier and how you will pay. Card numbers are not entered on this page.</p>
              <section className="mt-5">
                <h2 className="text-base font-semibold">Contact</h2>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="text-sm">Name
                    <input required className={fieldClass} value={address.name} onChange={(event) => set('name', event.target.value)} autoComplete="name" />
                  </label>
                  <label className="text-sm">Phone
                    <input required className={fieldClass} value={address.phone} onChange={(event) => set('phone', event.target.value)} autoComplete="tel" />
                  </label>
                  <label className="text-sm sm:col-span-2">Email
                    <input required type="email" className={fieldClass} value={address.email} onChange={(event) => set('email', event.target.value)} autoComplete="email" />
                  </label>
                </div>
              </section>
              <section className="mt-5">
                <h2 className="text-base font-semibold">Delivery</h2>
                <div className="mt-2 grid gap-1.5">
                  <label className={optionClass(delivery === 'jnt')}><span className="flex items-center gap-2"><input type="radio" name="delivery" checked={delivery === 'jnt'} onChange={() => setDelivery('jnt')} /> J&T Express</span><span className="font-medium tabular-nums">{rateFor('jnt')}</span></label>
                  <label className={optionClass(delivery === 'lbc')}><span className="flex items-center gap-2"><input type="radio" name="delivery" checked={delivery === 'lbc'} onChange={() => setDelivery('lbc')} /> LBC</span><span className="font-medium tabular-nums">{rateFor('lbc')}</span></label>
                  {state.settings.pickupEnabled ? <label className={optionClass(delivery === 'store_pickup')}><span className="flex items-center gap-2"><input type="radio" name="delivery" checked={delivery === 'store_pickup'} onChange={() => setDelivery('store_pickup')} /> Store pickup</span><span className="font-medium tabular-nums">{rateFor('store_pickup')}</span></label> : null}
                </div>
                {delivery === 'store_pickup' ? (
                  <label className="mt-2 block text-sm">Pickup branch
                    <select className={fieldClass} value={branchId} onChange={(event) => setBranchId(event.target.value)}>
                      {storeBranches.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.address}</option>)}
                    </select>
                  </label>
                ) : (
                  <div className="mt-2 grid gap-2 sm:grid-cols-6">
                    <label className="text-sm sm:col-span-6">Street address
                      <input required className={fieldClass} value={address.line1} onChange={(event) => set('line1', event.target.value)} autoComplete="address-line1" />
                    </label>
                    <label className="text-sm sm:col-span-2">City
                      <input required className={fieldClass} value={address.city} onChange={(event) => set('city', event.target.value)} autoComplete="address-level2" />
                    </label>
                    <label className="text-sm sm:col-span-2">Region
                      <input className={fieldClass} value={address.region} onChange={(event) => set('region', event.target.value)} autoComplete="address-level1" />
                    </label>
                    <label className="text-sm sm:col-span-2">Postal code
                      <input className={fieldClass} value={address.postal} onChange={(event) => set('postal', event.target.value)} autoComplete="postal-code" />
                    </label>
                    <label className="text-sm sm:col-span-6">Delivery area
                      <select className={fieldClass} value={zone} onChange={(event) => setZone(event.target.value as ShippingZone)}>
                        {shippingZones.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                      </select>
                    </label>
                    <p className="text-xs leading-5 text-muted sm:col-span-6">Rates are for a boxed phone, about 500 g to 1 kg, sent from Davao. J&T uses the January 2025 Mindanao-origin schedule. LBC uses the published domestic figures for that route. The store can change either rate. Delivery is free from ₱50,000.</p>
                  </div>
                )}
              </section>
              <section className="mt-5">
                <h2 className="text-base font-semibold">Payment</h2>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {state.settings.codEnabled ? <label className={optionClass(payment === 'cod')}><span className="flex items-center gap-2"><input type="radio" name="pay" checked={payment === 'cod'} onChange={() => setPayment('cod')} /> Cash on delivery</span></label> : null}
                  <label className={optionClass(payment === 'bank_transfer')}><span className="flex items-center gap-2"><input type="radio" name="pay" checked={payment === 'bank_transfer'} onChange={() => setPayment('bank_transfer')} /> Bank transfer</span></label>
                  <label className={optionClass(payment === 'e_wallet')}><span className="flex items-center gap-2"><input type="radio" name="pay" checked={payment === 'e_wallet'} onChange={() => setPayment('e_wallet')} /> E-wallet</span></label>
                  <label className={optionClass(payment === 'card_manual')}><span className="flex items-center gap-2"><input type="radio" name="pay" checked={payment === 'card_manual'} onChange={() => setPayment('card_manual')} /> Pay at the store</span></label>
                </div>
                <p className="mt-2 text-sm text-muted">{payment === 'bank_transfer' ? state.settings.bankInstructions : payment === 'e_wallet' ? state.settings.eWalletInstructions : payment === 'card_manual' ? state.settings.cardManualNote : 'Cash is confirmed by the store after delivery. This page does not collect it.'}</p>
                {showTransfer && state.settings.paymentQr ? (
                  <figure className="mt-3 flex items-center gap-3">
                    <img src={state.settings.paymentQr} alt="Payment QR" className="h-28 w-28 rounded-md border border-line bg-white object-contain" />
                    <figcaption className="text-sm text-muted">Scan the store QR, then upload a screenshot of the payment.</figcaption>
                  </figure>
                ) : null}
                {showTransfer ? (
                  <label className="mt-3 block text-sm">Screenshot of the payment
                    <input
                      type="file"
                      accept="image/*"
                      className="mt-1 block w-full text-sm file:mr-3 file:h-9 file:rounded-md file:border-0 file:bg-brand file:px-3 file:text-sm file:font-semibold file:text-white hover:file:bg-brand-dark"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        setProofError('')
                        if (!file) return
                        void readImageFile(file).then(setProof).catch(() => setProofError('Could not read that image.'))
                      }}
                    />
                    {proof ? <img src={proof} alt="Uploaded payment screenshot" className="mt-2 h-24 w-24 rounded-md border border-line object-cover" /> : null}
                    {proofError ? <span className="mt-1 block text-accent">{proofError}</span> : null}
                  </label>
                ) : null}
              </section>
              <button type="submit" className={`${primaryButton} mt-5 w-full`} disabled={Boolean(quote?.problem)}>Place order</button>
            </div>
            <div className="order-1 border-b border-line lg:order-2 lg:border-b-0 lg:border-l">{summary}</div>
          </form>
        )}
      </div>
    </StoreChrome>
  )
}

const categoryOrder = ['Smartphones', 'Tablets', 'Laptops', 'Wearables', 'Audio', 'Accessories']

function phoneGeneration(title: string) {
  if (title.startsWith('iPhone SE')) return 'iPhone SE'
  const match = title.match(/^iPhone (\d+|X)/)
  return match ? `iPhone ${match[1]}` : ''
}

export function WholesaleStorePage() {
  const navigate = useNavigate()
  const { state, api } = useDemo()
  const buyer = state.customers.find((customer) => customer.kind === 'wholesale')
  const products = useMemo(
    () => state.products.filter((product) => product.status === 'active' && product.variants.some((variant) => variant.available)),
    [state.products],
  )
  const categories = categoryOrder.filter((category) => products.some((product) => product.category === category))
  const [category, setCategory] = useState('All')
  const [generation, setGeneration] = useState('')
  const [query, setQuery] = useState('')
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const selected = products.find((product) => product.id === productId) ?? products[0]
  const available = selected?.variants.filter((variant) => variant.available) ?? []
  const [variantId, setVariantId] = useState(available[0]?.id ?? '')
  const variant = available.find((item) => item.id === variantId) ?? available[0]
  const [quantity, setQuantity] = useState(variant?.wholesaleMinQty ?? 2)
  const quote = buyer && variant ? quoteDraft(state, buyer.id, [{ variantId: variant.id, quantity }]) : null
  const visible = products.filter((product) => {
    if (category !== 'All' && product.category !== category) return false
    if (generation && phoneGeneration(product.title) !== generation) return false
    const q = query.trim().toLowerCase()
    if (!q) return true
    return product.title.toLowerCase().includes(q) || product.variants.some((item) => variantLabel(item).toLowerCase().includes(q))
  })
  const generations = ['iPhone 18', 'iPhone 17', 'iPhone 16', 'iPhone 15', 'iPhone 14', 'iPhone 13', 'iPhone 12', 'iPhone 11', 'iPhone SE', 'iPhone X']
  const showGenerations = category === 'All' || category === 'Smartphones'
  const chooseProduct = (product: Product) => {
    const next = product.variants.find((item) => item.available) ?? product.variants[0]
    setProductId(product.id)
    setVariantId(next?.id ?? '')
    setQuantity(next?.wholesaleMinQty ?? 2)
  }
  const putInCart = () => {
    if (!variant) return null
    const current = state.cart.find((line) => line.variantId === variant.id)?.quantity ?? 0
    return api.setCartQuantity(variant.id, current + quantity, 'wholesale')
  }
  const orderPanel = (
    <div className="grid gap-3">
      <div>
        <p className="font-medium">{selected?.title ?? 'Select an item'}</p>
        <p className="text-xs text-muted">{variant ? `${variantLabel(variant)} · minimum ${variant.wholesaleMinQty}` : ''}</p>
      </div>
      {available.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {available.map((item) => (
            <button key={item.id} type="button" className={`min-h-11 rounded-md border px-3 text-sm ${item.id === variant?.id ? 'border-brand bg-brand-soft' : 'border-line'}`} onClick={() => { setVariantId(item.id); setQuantity(item.wholesaleMinQty) }}>
              {variantLabel(item)}
            </button>
          ))}
        </div>
      ) : null}
      <label className="text-sm">Quantity
        <input className="mt-1 h-11 w-full rounded-md border border-line px-2" type="number" min={1} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
      </label>
      <p className="text-sm">{quote?.problem ?? (quote ? `Total ${formatMoney(quote.subtotal)}` : '')}</p>
      <div className="grid gap-2">
        <button type="button" className={primaryButton} disabled={Boolean(quote?.problem) || !variant} onClick={() => putInCart()}>Add to cart</button>
        <button type="button" className={secondaryButton} disabled={Boolean(quote?.problem) || !variant} onClick={() => { if (putInCart()?.ok) navigate('/checkout') }}>Buy now</button>
      </div>
    </div>
  )
  return (
    <StoreChrome>
      <div className="px-4 py-8 pb-64 lg:px-8 lg:pb-8">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <h1 className="text-3xl font-semibold">Wholesale</h1>
            <p className="mt-2 text-sm text-muted">Dealer prices and minimum quantities are listed with each item. Adding to the cart does not reduce stock.</p>
            <label className="mt-4 block text-sm">Search
              <input className="mt-1 h-11 w-full rounded-md border border-line px-3" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, color, or storage" />
            </label>
            <div className="mt-3 flex gap-2 overflow-x-auto" role="group" aria-label="Categories">
              {['All', ...categories].map((item) => (
                <button key={item} type="button" className={`shrink-0 rounded-full px-3 py-2 text-sm ${category === item ? 'bg-brand text-white' : 'bg-brand-soft text-brand-dark'}`} onClick={() => { setCategory(item); if (item !== 'All' && item !== 'Smartphones') setGeneration('') }}>
                  {item}
                </button>
              ))}
            </div>
            {showGenerations ? (
              <div className="mt-2 flex gap-2 overflow-x-auto" role="group" aria-label="iPhone generations">
                {generations.map((item) => (
                  <button key={item} type="button" className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium ${generation === item ? 'bg-brand-dark text-white' : 'bg-canvas text-ink'}`} onClick={() => setGeneration(generation === item ? '' : item)}>
                    {item}
                  </button>
                ))}
              </div>
            ) : null}
            {visible.length === 0 ? <p className="mt-6 text-sm">No items match that search.</p> : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visible.map((product) => {
                  const amounts = product.variants.filter((item) => item.available).map((item) => item.wholesalePriceCentavos)
                  const price = amounts.length ? Math.min(...amounts) : null
                  return (
                    <button key={product.id} type="button" className={`rounded-lg border bg-white p-3 text-left ${product.id === selected?.id ? 'border-brand' : 'border-line'}`} onClick={() => chooseProduct(product)}>
                      <span className="block h-28 overflow-hidden rounded-md bg-canvas">{shot(product)}</span>
                      <span className="mt-2 block text-sm font-medium">{product.title}</span>
                      <span className="mt-1 block text-sm font-semibold text-brand-dark">{price !== null ? formatMoney(price) : ''}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          <aside className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white p-3 shadow-lg lg:static lg:sticky lg:top-4 lg:z-auto lg:rounded-lg lg:border lg:p-4 lg:shadow-none">{orderPanel}</aside>
        </div>
      </div>
    </StoreChrome>
  )
}
