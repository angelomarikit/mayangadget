import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DeviceArt } from '../../components/DeviceArt'
import { Button, Field, PageHeader, Panel, centavosToInput, controlClass, pesosToCentavos } from '../../components/admin/ui'
import type { DeviceKind, ProductInput, ProductStatus } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'
import { readImageFile } from '../../lib/readImage'

const categories = ['Smartphones', 'Tablets', 'Laptops', 'Wearables', 'Audio', 'Accessories']
const deviceFor: Record<string, DeviceKind> = { Smartphones: 'phone', Tablets: 'tablet', Laptops: 'laptop', Wearables: 'watch', Audio: 'audio', Accessories: 'accessory' }

function blank(): ProductInput {
  return {
    title: '',
    description: '',
    brand: 'Apple',
    category: 'Smartphones',
    tags: [],
    specs: [{ label: '', value: '' }],
    status: 'active',
    collectionIds: [],
    seoTitle: '',
    seoDescription: '',
    slug: '',
    image: '',
    images: [],
    variants: [emptyVariant()],
  }
}

function emptyVariant(): ProductInput['variants'][number] {
  return {
    id: `var_draft_${crypto.randomUUID()}`,
    sku: '',
    color: '',
    storage: '',
    ram: '',
    model: '',
    priceCentavos: 0,
    compareAtCentavos: null,
    costCentavos: null,
    wholesalePriceCentavos: 0,
    wholesaleMinQty: 2,
    stockQty: 0,
    lowStockThreshold: 2,
    trackInventory: true,
    available: true,
    tint: '#1c3d73',
  }
}

function variantFieldId(variant: ProductInput['variants'][number], index: number, field: string) {
  return `${field}-${variant.id ?? `idx-${index}`}`
}

export function ProductEditorPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { state, api } = useDemo()
  const existing = state.products.find((product) => product.id === productId)
  const [form, setForm] = useState<ProductInput>(() => existing ? toInput(existing) : blank())
  const [tagText, setTagText] = useState(existing?.tags.join(', ') ?? '')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadBusy, setUploadBusy] = useState(false)

  useEffect(() => {
    if (existing) {
      setForm(toInput(existing))
      setTagText(existing.tags.join(', '))
    }
  }, [existing?.id])

  const set = (patch: Partial<ProductInput>) => setForm((current) => ({ ...current, ...patch }))
  const previewVariant = form.variants[0]

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    setUploadBusy(true)
    try {
      const added: string[] = []
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue
        added.push(await readImageFile(file, 1200))
      }
      if (added.length) {
        setForm((current) => {
          const images = [...(current.images ?? []), ...added]
          return { ...current, images, image: images[0] ?? '' }
        })
      }
    } finally {
      setUploadBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const removePhoto = (index: number) => {
    setForm((current) => {
      const images = (current.images ?? []).filter((_, itemIndex) => itemIndex !== index)
      return { ...current, images, image: images[0] ?? '' }
    })
  }

  const save = () => {
    const variants = form.variants.map((variant, index) => {
      const price = pesosToCentavos((document.getElementById(variantFieldId(variant, index, 'price')) as HTMLInputElement | null)?.value ?? '')
      const compareRaw = (document.getElementById(variantFieldId(variant, index, 'compare')) as HTMLInputElement | null)?.value ?? ''
      const costRaw = (document.getElementById(variantFieldId(variant, index, 'cost')) as HTMLInputElement | null)?.value ?? ''
      const wholesaleRaw = (document.getElementById(variantFieldId(variant, index, 'wholesale')) as HTMLInputElement | null)?.value ?? ''
      const wholesale = pesosToCentavos(wholesaleRaw)
      return {
        ...variant,
        priceCentavos: price ?? -1,
        compareAtCentavos: compareRaw.trim() ? pesosToCentavos(compareRaw) : null,
        costCentavos: costRaw.trim() ? pesosToCentavos(costRaw) : null,
        wholesalePriceCentavos: wholesale ?? variant.wholesalePriceCentavos,
      }
    })
    const images = form.images ?? []
    const result = api.saveProduct(
      { ...form, tags: tagText.split(',').map((tag) => tag.trim()).filter(Boolean), images, image: images[0] ?? '', variants },
      existing?.id ?? null,
    )
    if (result.ok && !existing) {
      const created = result.state.products[0]
      if (created) navigate(`/admin/products/${created.id}`)
    }
  }

  const photos = form.images ?? []

  return (
    <div>
      <PageHeader
        title={existing ? existing.title : 'New product'}
        description="Set the selling price, stock, and variants. The URL slug is created from the product title when you save."
        actions={<><Link to="/admin/products" className="inline-flex h-9 items-center rounded-md border border-line bg-white px-3 text-sm">Back</Link><Button variant="primary" onClick={save}>Save product</Button></>}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid gap-4">
          <Panel title="Product photos">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(event) => void addPhotos(event.target.files)}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" disabled={uploadBusy} onClick={() => fileInputRef.current?.click()}>
                {uploadBusy ? 'Uploading…' : 'Add photos'}
              </Button>
              <p className="text-sm text-muted">Choose one or more photos for this product.</p>
            </div>
            {photos.length ? (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {photos.map((src, index) => (
                  <li key={`${index}-${src.slice(0, 24)}`} className="relative">
                    <img src={src} alt="" className="aspect-square w-full rounded-lg border border-line object-contain" />
                    {index === 0 ? <span className="absolute left-2 top-2 rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-white">Cover</span> : null}
                    <button type="button" className="mt-1 text-xs text-accent hover:underline" onClick={() => removePhoto(index)}>Remove</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted">No photos yet.</p>
            )}
          </Panel>
          <Panel title="Product information">
            <div className="grid gap-3">
              <Field label="Title"><input className={controlClass()} value={form.title} onChange={(event) => set({ title: event.target.value })} /></Field>
              <Field label="Description"><textarea className="min-h-28 w-full rounded-md border border-line px-2.5 py-2 text-sm" value={form.description} onChange={(event) => set({ description: event.target.value })} /></Field>
              <div className="flex h-28 items-center gap-3 rounded-md border border-dashed border-line p-3">
                <div className="h-24 w-16 overflow-hidden rounded border border-line">
                  {photos[0] ? (
                    <img src={photos[0]} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <DeviceArt kind={deviceFor[form.category] ?? 'phone'} tint={previewVariant?.tint ?? '#0647b8'} label={form.title || 'Product'} />
                  )}
                </div>
                <p className="text-sm text-muted">The first photo is the cover on the storefront.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Brand"><input className={controlClass()} value={form.brand} onChange={(event) => set({ brand: event.target.value })} /></Field>
                <Field label="Category">
                  <select className={controlClass()} value={form.category} onChange={(event) => set({ category: event.target.value })}>
                    {categories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </Field>
              </div>
              <fieldset>
                <legend className="mb-1 text-sm font-medium">Collections</legend>
                <p className="mb-2 text-xs text-muted">If none are selected, the product is added to the collection that matches its category.</p>
                <div className="grid gap-1">
                  {state.collections.map((collection) => (
                    <label key={collection.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={form.collectionIds.includes(collection.id)} onChange={(event) => set({ collectionIds: event.target.checked ? [...form.collectionIds, collection.id] : form.collectionIds.filter((id) => id !== collection.id) })} />
                      {collection.title}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="Tags" hint="Comma separated."><input className={controlClass()} value={tagText} onChange={(event) => setTagText(event.target.value)} /></Field>
              <div>
                <p className="mb-2 text-sm font-medium">Specifications</p>
                {form.specs.map((spec, index) => (
                  <div key={index} className="mb-2 grid grid-cols-[1fr_1fr_auto] gap-2">
                    <input aria-label="Specification label" className={controlClass()} placeholder="Label" value={spec.label} onChange={(event) => set({ specs: form.specs.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item) })} />
                    <input aria-label="Specification value" className={controlClass()} placeholder="Value" value={spec.value} onChange={(event) => set({ specs: form.specs.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item) })} />
                    <Button type="button" onClick={() => set({ specs: form.specs.filter((_, itemIndex) => itemIndex !== index) })}>Remove</Button>
                  </div>
                ))}
                <Button type="button" onClick={() => set({ specs: [...form.specs, { label: '', value: '' }] })}>Add specification</Button>
              </div>
            </div>
          </Panel>
          <Panel title="Variants">
            <div className="grid gap-4">
              {form.variants.map((variant, index) => (
                <div key={variant.id ?? `idx-${index}`} className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-2 sm:col-span-2">
                    <p className="text-sm font-medium text-ink">Variant {index + 1}</p>
                    {form.variants.length > 1 ? (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setForm((current) => (current.variants.length <= 1 ? current : { ...current, variants: current.variants.filter((_, itemIndex) => itemIndex !== index) }))}
                      >
                        Remove variant
                      </Button>
                    ) : null}
                  </div>
                  <Field label="SKU"><input className={controlClass()} value={variant.sku} onChange={(event) => updateVariant(setForm, index, { sku: event.target.value })} /></Field>
                  <Field label="Color"><input className={controlClass()} value={variant.color} onChange={(event) => updateVariant(setForm, index, { color: event.target.value })} /></Field>
                  <Field label="Storage"><input className={controlClass()} value={variant.storage} onChange={(event) => updateVariant(setForm, index, { storage: event.target.value })} /></Field>
                  <Field label="RAM"><input className={controlClass()} value={variant.ram} onChange={(event) => updateVariant(setForm, index, { ram: event.target.value })} /></Field>
                  <Field label="Model"><input className={controlClass()} value={variant.model} onChange={(event) => updateVariant(setForm, index, { model: event.target.value })} /></Field>
                  <Field label="Selling price (PHP)"><input id={variantFieldId(variant, index, 'price')} className={controlClass()} defaultValue={centavosToInput(variant.priceCentavos)} inputMode="decimal" /></Field>
                  <Field label="Compare-at price" hint="Leave blank unless a genuine reference price exists."><input id={variantFieldId(variant, index, 'compare')} className={controlClass()} defaultValue={variant.compareAtCentavos ? centavosToInput(variant.compareAtCentavos) : ''} inputMode="decimal" /></Field>
                  <Field label="Cost per item" hint="Administrators only. Hidden from the storefront."><input id={variantFieldId(variant, index, 'cost')} className={controlClass()} defaultValue={variant.costCentavos ? centavosToInput(variant.costCentavos) : ''} inputMode="decimal" /></Field>
                  <Field label="Wholesale price (PHP)" hint="Wholesale price for buyers who meet the minimum quantity."><input id={variantFieldId(variant, index, 'wholesale')} className={controlClass()} defaultValue={centavosToInput(variant.wholesalePriceCentavos)} inputMode="decimal" /></Field>
                  <Field label="Wholesale minimum quantity"><input className={controlClass()} type="number" min={1} value={variant.wholesaleMinQty} onChange={(event) => updateVariant(setForm, index, { wholesaleMinQty: Number(event.target.value) })} /></Field>
                  <Field label="Stock"><input className={controlClass()} type="number" value={variant.stockQty} onChange={(event) => updateVariant(setForm, index, { stockQty: Number(event.target.value) })} /></Field>
                  <Field label="Low-stock threshold"><input className={controlClass()} type="number" value={variant.lowStockThreshold} onChange={(event) => updateVariant(setForm, index, { lowStockThreshold: Number(event.target.value) })} /></Field>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={variant.trackInventory} onChange={(event) => updateVariant(setForm, index, { trackInventory: event.target.checked })} /> Track inventory</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={variant.available} onChange={(event) => updateVariant(setForm, index, { available: event.target.checked })} /> Available</label>
                </div>
              ))}
              <Button type="button" onClick={() => setForm((current) => ({ ...current, variants: [...current.variants, emptyVariant()] }))}>Add variant</Button>
            </div>
          </Panel>
        </div>
        <Panel title="Status">
          <Field label="Product status">
            <select className={controlClass()} value={form.status} onChange={(event) => set({ status: event.target.value as ProductStatus })}>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
          <p className="mt-3 text-xs text-muted">Only Active products appear on the live store. Draft hides them from customers; archiving does not delete order history.</p>
        </Panel>
      </div>
    </div>
  )
}

function toInput(product: NonNullable<ReturnType<typeof useDemo>['state']['products'][number]>): ProductInput {
  const images = product.images?.length ? [...product.images] : product.image ? [product.image] : []
  return {
    title: product.title,
    description: product.description,
    brand: product.brand,
    category: product.category,
    tags: product.tags,
    specs: product.specs.length ? product.specs : [{ label: '', value: '' }],
    status: product.status,
    collectionIds: product.collectionIds,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    slug: product.slug,
    image: images[0] ?? '',
    images,
    variants: product.variants.map((variant) => ({ ...variant })),
  }
}

function updateVariant(setForm: Dispatch<SetStateAction<ProductInput>>, index: number, patch: Partial<ProductInput['variants'][number]>) {
  setForm((current) => ({ ...current, variants: current.variants.map((variant, itemIndex) => itemIndex === index ? { ...variant, ...patch } : variant) }))
}