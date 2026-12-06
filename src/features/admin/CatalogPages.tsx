import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useDemo } from '../../demo/DemoProvider'
import { collectionCover, defaultCollectionCovers } from '../../content/collectionCovers'
import { Button, Empty, Field, PageHeader, Panel, controlClass } from '../../components/admin/ui'

export function CollectionsPage() {
  const { state } = useDemo()
  return (
    <div>
      <PageHeader title="Collections" description="Manual collections." actions={<Link to="/admin/collections/new" className="inline-flex h-9 items-center rounded-md bg-brand px-3 text-sm font-medium text-white">Add collection</Link>} />
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-canvas text-xs uppercase text-muted"><tr><th className="px-3 py-2 font-medium">Collection</th><th className="px-3 py-2 font-medium">Products</th><th className="px-3 py-2 font-medium">Status</th></tr></thead>
          <tbody>
            {state.collections.map((collection) => (
              <tr key={collection.id} className="border-t border-line">
                <td className="px-3 py-2"><Link className="font-medium text-brand" to={`/admin/collections/${collection.id}`}>{collection.title}</Link><p className="text-xs text-muted">/collections/{collection.slug}</p></td>
                <td className="px-3 py-2">{collection.productIds.length}</td>
                <td className="px-3 py-2">{collection.published ? 'Published' : 'Hidden'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function CollectionEditorPage() {
  const { collectionId } = useParams()
  const { state, api } = useDemo()
  const existing = state.collections.find((collection) => collection.id === collectionId)
  const [title, setTitle] = useState(existing?.title ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [slug, setSlug] = useState(existing?.slug ?? '')
  const [published, setPublished] = useState(existing?.published ?? false)
  const [productIds, setProductIds] = useState<string[]>(existing?.productIds ?? [])
  const [seoTitle, setSeoTitle] = useState(existing?.seoTitle ?? '')
  const [seoDescription, setSeoDescription] = useState(existing?.seoDescription ?? '')
  const [image, setImage] = useState(existing?.image || (existing ? collectionCover(existing) : ''))
  if (collectionId && collectionId !== 'new' && !existing) return <p>We could not find that collection.</p>
  const move = (index: number, direction: -1 | 1) => {
    const next = [...productIds]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    setProductIds(next)
  }
  return (
    <div>
      <PageHeader title={existing ? existing.title : 'New collection'} actions={<Button variant="primary" onClick={() => api.saveCollection({ id: existing?.id ?? null, title, description, slug, published, productIds, seoTitle, seoDescription, tint: existing?.tint ?? '#0647b8', image })}>Save collection</Button>} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Details">
          <div className="grid gap-3">
            <Field label="Name"><input className={controlClass()} value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
            <Field label="Description"><textarea className="min-h-24 w-full rounded-md border border-line px-2 py-2 text-sm" value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
            <Field label="URL slug"><input className={controlClass()} value={slug} onChange={(event) => setSlug(event.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} /> Published</label>
            <Field label="Cover image" hint="Upload a new image or keep the current cover.">
              <input className={controlClass()} value={image.startsWith('data:') ? '' : image} placeholder={defaultCollectionCovers[slug] ?? '/images/collections/name.webp'} onChange={(event) => setImage(event.target.value)} />
            </Field>
            <Field label="Upload cover">
              <input className="block w-full text-sm" type="file" accept="image/*" onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => setImage(String(reader.result))
                reader.readAsDataURL(file)
              }} />
            </Field>
            {image ? <img src={image} alt="" width={819} height={1024} className="aspect-[4/5] w-full max-w-48 rounded-lg object-cover object-center" /> : <div className="aspect-[4/5] w-full max-w-48 rounded-lg" style={{ background: existing?.tint ?? '#0647b8' }} />}
          </div>
        </Panel>
        <Panel title="Products and order">
          <div className="grid gap-2">
            {state.products.filter((product) => product.status !== 'archived').map((product) => (
              <label key={product.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={productIds.includes(product.id)} onChange={(event) => setProductIds((current) => event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id))} />
                {product.title}
              </label>
            ))}
          </div>
          <ol className="mt-4 grid gap-1">
            {productIds.map((id, index) => (
              <li key={id} className="flex items-center justify-between gap-2 text-sm">
                <span>{index + 1}. {state.products.find((product) => product.id === id)?.title}</span>
                <span className="flex gap-1">
                  <Button size="sm" type="button" onClick={() => move(index, -1)}>Up</Button>
                  <Button size="sm" type="button" onClick={() => move(index, 1)}>Down</Button>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-4 grid gap-3">
            <Field label="SEO title"><input className={controlClass()} value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} /></Field>
            <Field label="SEO description"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} /></Field>
          </div>
        </Panel>
      </div>
    </div>
  )
}

export function InventoryPage() {
  const { state, api } = useDemo()
  const [variantId, setVariantId] = useState(state.products[0]?.variants[0]?.id ?? '')
  const [delta, setDelta] = useState('1')
  const [reason, setReason] = useState('')
  const [key, setKey] = useState(() => crypto.randomUUID())
  const rows = state.products.flatMap((product) => product.variants.map((variant) => ({ product, variant })))
  return (
    <div>
      <PageHeader title="Inventory" description="On-hand stock falls only when an order is fulfilled. Drafts, wholesale placement, and checkout recovery do not change it. Each movement uses a one-time key, so the same fulfillment cannot decrement twice." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-canvas text-xs uppercase text-muted">
              <tr><th className="px-3 py-2 font-medium">Product</th><th className="px-3 py-2 font-medium">SKU</th><th className="px-3 py-2 font-medium">On hand</th><th className="px-3 py-2 font-medium">Threshold</th><th className="px-3 py-2 font-medium">Available</th></tr>
            </thead>
            <tbody>
              {rows.map(({ product, variant }) => (
                <tr key={variant.id} className="border-t border-line">
                  <td className="px-3 py-2">{product.title}<span className="block text-xs text-muted">{[variant.color, variant.storage, variant.model].filter(Boolean).join(' · ')}</span></td>
                  <td className="px-3 py-2">{variant.sku}</td>
                  <td className="px-3 py-2">{variant.stockQty}{variant.stockQty <= variant.lowStockThreshold ? ' · low' : ''}</td>
                  <td className="px-3 py-2">{variant.lowStockThreshold}</td>
                  <td className="px-3 py-2">{variant.available ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Panel title="Adjust stock">
          <div className="grid gap-3">
            <Field label="Variant">
              <select className={controlClass()} value={variantId} onChange={(event) => setVariantId(event.target.value)}>
                {rows.map(({ product, variant }) => <option key={variant.id} value={variant.id}>{product.title} · {variant.sku}</option>)}
              </select>
            </Field>
            <Field label="Change" hint="Use a negative number to remove units."><input className={controlClass()} value={delta} onChange={(event) => setDelta(event.target.value)} /></Field>
            <Field label="Reason"><input className={controlClass()} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
            <Button variant="primary" onClick={() => {
              const result = api.adjustInventory({ variantId, delta: Number(delta), reason, idempotencyKey: key })
              if (result.ok) { setReason(''); setKey(crypto.randomUUID()) }
            }}>Apply once</Button>
          </div>
        </Panel>
      </div>
      <Panel title="Movements">
        {state.movements.length === 0 ? <Empty title="No movements" body="Fulfillments and adjustments will be listed here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase text-muted"><tr><th className="py-1 font-medium">When</th><th className="py-1 font-medium">SKU</th><th className="py-1 font-medium">Change</th><th className="py-1 font-medium">Reason</th></tr></thead>
              <tbody>
                {[...state.movements].reverse().map((movement) => {
                  const variant = rows.find((row) => row.variant.id === movement.variantId)?.variant
                  return (
                    <tr key={movement.id} className="border-t border-line">
                      <td className="py-1.5">{movement.at.slice(0, 16).replace('T', ' ')}</td>
                      <td>{variant?.sku ?? movement.variantId}</td>
                      <td>{movement.delta > 0 ? `+${movement.delta}` : movement.delta}</td>
                      <td>{movement.reason}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <p className="mt-3 text-xs text-muted">On-hand counts are the quantities saved on each variant.</p>
    </div>
  )
}
