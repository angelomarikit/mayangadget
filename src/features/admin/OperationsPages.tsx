import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { customerName, formatDateTime, formatMoney, quoteDraft } from '../../domain/commerce'
import { bestSellers, channelSales, confirmedSales, fulfillmentAging, paymentMix, salesWindow } from '../../domain/metrics'
import type { BlogPost, DraftOrder, PageDocument, StoreSettings } from '../../domain/types'
import { shippingZones, defaultJntRates, defaultLbcRates, type ShippingZone } from '../../domain/shipping'
import { readImageFile } from '../../lib/readImage'
import { useDemo } from '../../demo/DemoProvider'
import { Button, Empty, Field, PageHeader, Panel, Tabs, controlClass } from '../../components/admin/ui'

export function DraftOrdersPage() {
  const { state, api } = useDemo()
  return (
    <div>
      <PageHeader title="Draft orders" description="Drafts price from the customer’s retail or wholesale tier. Saving or converting a draft does not change stock." />
      {state.drafts.length === 0 ? <Empty title="No drafts" body="Converted drafts leave this list. Stock is unchanged until a later fulfillment." /> : (
        <ul className="grid gap-2">
          {state.drafts.map((draft) => {
            const quote = quoteDraft(state, draft.customerId, draft.lines)
            return (
              <li key={draft.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white px-3 py-3">
                <div>
                  <p className="font-medium">{draft.number} · {draft.channel === 'wholesale' ? 'Wholesale' : 'Online Store'}</p>
                  <p className="text-sm text-muted">{customerName(state, draft.customerId)}</p>
                  <ul className="mt-1 text-sm">
                    {quote?.lines.map((line) => <li key={line.variantId}>{line.title} · {line.label} × {line.quantity} · {formatMoney(line.lineTotal)}</li>)}
                  </ul>
                  <p className="text-sm">{quote ? formatMoney(quote.total) : 'Could not price this draft'}{quote && quote.shipping === 0 ? ' · delivery included' : ''}</p>
                  {draft.note ? <p className="text-xs text-muted">{draft.note}</p> : null}
                  {quote?.problem ? <p className="text-sm text-red-700">{quote.problem}</p> : null}
                </div>
                <Button variant="primary" onClick={() => api.convertDraft(draft.id)}>Convert to open order</Button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function AbandonedPage() {
  const { state, api } = useDemo()
  const [notes, setNotes] = useState<Record<string, string>>({})
  return (
    <div>
      <PageHeader title="Abandoned checkouts" description="Record the message staff will use. Nothing is emailed or texted from this screen. Turning a checkout into a draft does not reduce stock." />
      {state.abandoned.length === 0 ? <Empty title="No abandoned checkouts" body="Recovered checkouts stay here with a recovered status." /> : (
        <ul className="grid gap-2">
          {state.abandoned.map((item) => (
            <li key={item.id} className="rounded-lg border border-line bg-white px-3 py-3">
              <p className="font-medium">{item.customerLabel} · {item.status}</p>
              <p className="text-sm text-muted">{item.email} · {item.summary}</p>
              <p className="text-sm">{formatMoney(item.totalCentavos)} · updated {formatDateTime(item.updatedAt)}</p>
              {item.recoveryNote ? <p className="mt-2 text-sm">Saved message: {item.recoveryNote}</p> : null}
              {item.status !== 'recovered' ? (
                <form className="mt-3 grid max-w-xl gap-2" onSubmit={(event) => { event.preventDefault(); api.recordRecovery(item.id, notes[item.id] ?? '') }}>
                  <Field label="Recovery message">
                    <textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={notes[item.id] ?? item.recoveryNote} onChange={(event) => setNotes({ ...notes, [item.id]: event.target.value })} />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit">Save message</Button>
                    <Button type="button" variant="primary" onClick={() => api.recoverAbandoned(item.id)}>Create draft</Button>
                  </div>
                </form>
              ) : <p className="mt-2 text-sm text-muted">A draft was created from this checkout. No message was sent.</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function WholesalePage() {
  const { state, api } = useDemo()
  const wholesalers = state.customers.filter((customer) => customer.kind === 'wholesale')
  const variants = state.products.flatMap((product) => product.variants.filter((variant) => variant.available).map((variant) => ({ product, variant })))
  const [customerId, setCustomerId] = useState(wholesalers[0]?.id ?? '')
  const [variantId, setVariantId] = useState(variants[0]?.variant.id ?? '')
  const [quantity, setQuantity] = useState(variants[0]?.variant.wholesaleMinQty ?? 2)
  const [note, setNote] = useState('')
  const quote = customerId ? quoteDraft(state, customerId, [{ variantId, quantity }]) : null
  const draft = (): DraftOrder => ({
    id: crypto.randomUUID(),
    number: `DRAFT-${30 + state.drafts.length}`,
    customerId,
    channel: 'wholesale',
    lines: [{ variantId, quantity }],
    note,
    updatedAt: new Date().toISOString(),
  })
  return (
    <div>
      <PageHeader title="Wholesale desk" description="Bulk orders use the working dealer price and each variant’s minimum quantity. Creating the order does not reduce stock. Stock falls when the order is fulfilled." />
      <form className="grid max-w-2xl gap-3" onSubmit={(event) => event.preventDefault()}>
        <Field label="Wholesale customer">
          <select className={controlClass()} value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
            {wholesalers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
          </select>
        </Field>
        <Field label="Variant">
          <select className={controlClass()} value={variantId} onChange={(event) => {
            const next = variants.find((item) => item.variant.id === event.target.value)
            setVariantId(event.target.value)
            if (next) setQuantity(next.variant.wholesaleMinQty)
          }}>
            {variants.map((item) => <option key={item.variant.id} value={item.variant.id}>{item.product.title} · {item.variant.sku} · min {item.variant.wholesaleMinQty} · {formatMoney(item.variant.wholesalePriceCentavos)}</option>)}
          </select>
        </Field>
        <Field label="Quantity"><input className={controlClass()} type="number" min={1} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></Field>
        <Field label="Note"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={note} onChange={(event) => setNote(event.target.value)} /></Field>
        <p className="text-sm">{quote?.problem ?? (quote ? `Total ${formatMoney(quote.total)}. Delivery ${quote.shipping === 0 ? 'included' : formatMoney(quote.shipping)}.` : 'Choose a wholesale customer.')}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => api.saveDraft(draft())}>Save draft</Button>
          <Button type="button" variant="primary" onClick={() => api.placeWholesale(draft())}>Open wholesale order</Button>
        </div>
      </form>
    </div>
  )
}

export function MediaPage() {
  const { state, api } = useDemo()
  const [name, setName] = useState('')
  return (
    <div>
      <PageHeader title="Media library" description="Images used by the store." />
      <form className="mb-4 flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); api.addMedia(name); setName('') }}>
        <label className="text-sm">Image name<input className={`${controlClass()} mt-1 w-64`} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <Button type="submit" variant="primary" className="self-end">Add image</Button>
      </form>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {state.media.map((asset) => (
          <article key={asset.id} className="overflow-hidden rounded-lg border border-line bg-white">
            <div className="h-24" style={{ background: asset.tint }} />
            <p className="px-2 py-2 text-sm">{asset.name}</p>
            <p className="px-2 pb-2 text-xs text-muted">{asset.alt}</p>
          </article>
        ))}
      </div>
    </div>
  )
}

export function BlogPage() {
  const { state } = useDemo()
  return (
    <div>
      <PageHeader title="Blog posts" description="Drafts stay off the storefront preview until published." actions={<Link to="/admin/blog/new" className="inline-flex h-9 items-center rounded-md bg-brand px-3 text-sm font-medium text-white">New article</Link>} />
      <ul className="grid gap-2">
        {state.posts.map((post) => (
          <li key={post.id} className="rounded-lg border border-line bg-white px-3 py-3">
            <Link className="font-medium text-brand" to={`/admin/blog/${post.id}`}>{post.title}</Link>
            <p className="text-sm text-muted">{post.status} · {post.excerpt}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BlogEditorPage() {
  const { postId } = useParams()
  const navigate = useNavigate()
  const { state, api } = useDemo()
  const existing = state.posts.find((post) => post.id === postId)
  const [form, setForm] = useState<BlogPost>(() => existing ?? { id: crypto.randomUUID(), title: '', slug: '', excerpt: '', body: '', status: 'draft', updatedAt: new Date().toISOString() })
  if (postId && postId !== 'new' && !existing) return <p>Article not found.</p>
  return (
    <div>
      <PageHeader title={existing ? 'Edit article' : 'New article'} actions={<Button variant="primary" onClick={() => { const result = api.savePost({ ...form, updatedAt: new Date().toISOString() }); if (result.ok && !existing) navigate('/admin/blog') }}>Save article</Button>} />
      <div className="grid max-w-3xl gap-3">
        <Field label="Title"><input className={controlClass()} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field>
        <Field label="Slug"><input className={controlClass()} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} /></Field>
        <Field label="Excerpt"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={form.excerpt} onChange={(event) => setForm({ ...form, excerpt: event.target.value })} /></Field>
        <Field label="Body"><textarea className="min-h-40 w-full rounded-md border border-line px-2 py-2 text-sm" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></Field>
        <Field label="Status">
          <select className={controlClass()} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as BlogPost['status'] })}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </Field>
      </div>
    </div>
  )
}

export function PagesAdminPage() {
  const { state } = useDemo()
  return (
    <div>
      <PageHeader title="Pages" description="Legal and policy pages stay drafts until the business owner approves the copy." actions={<Link to="/admin/online-store/pages/new" className="inline-flex h-9 items-center rounded-md bg-brand px-3 text-sm font-medium text-white">New page</Link>} />
      <ul className="grid gap-2">
        {state.pages.map((page) => (
          <li key={page.id} className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-3">
            <div>
              <Link className="font-medium text-brand" to={`/admin/online-store/pages/${page.id}`}>{page.title}</Link>
              <p className="text-xs text-muted">/{page.slug} · {page.status}{page.policy ? ' · owner approval required' : ''}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PageEditorPage() {
  const { pageId } = useParams()
  const { state, api } = useDemo()
  const existing = state.pages.find((page) => page.id === pageId)
  const [form, setForm] = useState<PageDocument>(() => existing ?? { id: crypto.randomUUID(), title: '', slug: '', body: '', status: 'draft', seoTitle: '', seoDescription: '', policy: false })
  const [accepted, setAccepted] = useState(false)
  if (pageId && pageId !== 'new' && !existing) return <p>Page not found.</p>
  return (
    <div>
      <PageHeader title={form.title || 'New page'} actions={<Button variant="primary" onClick={() => api.savePage(form)}>Save page</Button>} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid gap-3">
          <Field label="Title"><input className={controlClass()} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value, seoTitle: form.seoTitle || event.target.value })} /></Field>
          <Field label="Content"><textarea className="min-h-56 w-full rounded-md border border-line px-2 py-2 text-sm" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></Field>
        </div>
        <Panel title="Publication">
          <div className="grid gap-3">
            <Field label="URL slug"><input className={controlClass()} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} /></Field>
            <Field label="SEO title"><input className={controlClass()} value={form.seoTitle} onChange={(event) => setForm({ ...form, seoTitle: event.target.value })} /></Field>
            <Field label="Meta description"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={form.seoDescription} onChange={(event) => setForm({ ...form, seoDescription: event.target.value })} /></Field>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /> I have reviewed this page and it is ready to publish.</label>
            <Field label="State">
              <select className={controlClass()} value={form.status} disabled={form.status === 'draft' && !accepted && form.policy} onChange={(event) => setForm({ ...form, status: event.target.value as PageDocument['status'] })}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </Field>
            <div className="rounded-md bg-canvas p-3 text-sm">
              <p className="font-medium">{form.seoTitle || form.title || 'Page title'}</p>
              <p className="text-xs text-muted">{form.seoDescription || 'Search description preview.'}</p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}

export function FeedbackPage() {
  const { state, api } = useDemo()
  const [tab, setTab] = useState('all')
  const rows = state.feedback.filter((item) => tab === 'all' || item.status === tab || (tab === 'published' && item.status === 'published'))
  return (
    <div>
      <PageHeader title="Feedback" description="Pending comments stay off the storefront until you publish them." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'all', label: 'All', count: state.feedback.length },
        { id: 'pending', label: 'Pending approval', count: state.feedback.filter((item) => item.status === 'pending').length },
        { id: 'published', label: 'Published', count: state.feedback.filter((item) => item.status === 'published').length },
      ]} />
      <ul className="mt-3 grid gap-2">
        {rows.map((item) => (
          <li key={item.id} className="rounded-lg border border-line bg-white px-3 py-3">
            <p className="text-sm">{item.body}</p>
            <p className="mt-1 text-xs text-muted">{customerName(state, item.customerId)} · {item.rating}/5 · {item.status}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="primary" onClick={() => api.moderate(item.id, 'published')}>Publish</Button>
              <Button size="sm" onClick={() => api.moderate(item.id, 'rejected')}>Reject</Button>
              <Button size="sm" onClick={() => api.moderate(item.id, 'pending')}>Mark pending</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AnalyticsPage() {
  const { report = 'sales' } = useParams()
  const { state } = useDemo()
  const window = salesWindow()
  const sales = confirmedSales(state.orders, window.currentStart, window.currentEnd)
  const sellers = bestSellers(state)
  const channels = channelSales(state.orders)
  const mix = paymentMix(state.orders)
  const aging = fulfillmentAging(state.orders)
  const exportReport = () => {
    const lines = [
      'section,label,value',
      `confirmed_sales,sample_week_centavos,${sales}`,
      `channel,online_store_confirmed_centavos,${channels.online_store}`,
      `channel,wholesale_confirmed_centavos,${channels.wholesale}`,
      ...mix.map((row) => `payment,${row.method},${row.amountCentavos}`),
      ...aging.map((row) => `aging,${row.number},${row.days}`),
      ...sellers.map((seller) => `units,${seller.title.replaceAll(',', ' ')},${seller.quantity}`),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'mayan-gadget-sales-demo.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div>
      <PageHeader title={report === 'orders' ? 'Order reports' : report === 'products' ? 'Product performance' : report === 'reports' ? 'Sales reports' : 'Sales overview'} description="Confirmed sales ignore pending cash on delivery." actions={<Button onClick={exportReport}>Download CSV</Button>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Confirmed sales in the sample week">
          <p className="text-2xl font-semibold">{formatMoney(sales)}</p>
          <p className="text-xs text-muted">{window.currentStart} – {window.currentEnd}</p>
        </Panel>
        <Panel title="Confirmed sales by channel">
          <ul className="text-sm">
            <li className="flex justify-between border-b border-line py-1"><span>Online Store</span><span>{formatMoney(channels.online_store)}</span></li>
            <li className="flex justify-between border-b border-line py-1"><span>Wholesale</span><span>{formatMoney(channels.wholesale)}</span></li>
          </ul>
        </Panel>
        <Panel title="Confirmed payment mix">
          <ul className="text-sm">
            {mix.map((row) => <li key={row.method} className="flex justify-between border-b border-line py-1"><span>{row.method}</span><span>{formatMoney(row.amountCentavos)}</span></li>)}
          </ul>
        </Panel>
        <Panel title="Open fulfillment aging">
          <ul className="text-sm">
            {aging.map((row) => <li key={row.number} className="flex justify-between border-b border-line py-1"><span>{row.number} · {row.channel === 'wholesale' ? 'Wholesale' : 'Online Store'} · {row.fulfillmentStatus}</span><span>{row.days}d</span></li>)}
          </ul>
        </Panel>
        <Panel title="Orders by status">
          <ul className="text-sm">
            {(['open', 'completed', 'cancelled', 'archived'] as const).map((status) => (
              <li key={status} className="flex justify-between border-b border-line py-1"><span>{status}</span><span>{state.orders.filter((order) => order.orderStatus === status).length}</span></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Product performance">
          <ul className="text-sm">
            {sellers.map((seller) => (
              <li key={seller.productId} className="flex justify-between border-b border-line py-1"><span>{seller.title}</span><span>{seller.quantity}</span></li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}

export function NavigationPage() {
  const { state, api } = useDemo()
  const [items, setItems] = useState(state.navigation)
  const move = (index: number, direction: -1 | 1) => {
    const next = [...items]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    setItems(next)
  }
  return (
    <div>
      <PageHeader title="Navigation" description="Labels and in-page links for the header and footer." actions={<Button variant="primary" onClick={() => api.saveNavigation(items)}>Save navigation</Button>} />
      <div className="grid gap-2">
        {items.map((item, index) => (
          <div key={item.id} className="grid gap-2 rounded-lg border border-line bg-white p-3 md:grid-cols-[8rem_1fr_1fr_auto]">
            <p className="text-xs uppercase text-muted">{item.menu}</p>
            <input aria-label="Label" className={controlClass()} value={item.label} onChange={(event) => setItems(items.map((entry) => entry.id === item.id ? { ...entry, label: event.target.value } : entry))} />
            <input aria-label="Link" className={controlClass()} value={item.href} onChange={(event) => setItems(items.map((entry) => entry.id === item.id ? { ...entry, href: event.target.value } : entry))} />
            <span className="flex gap-1">
              <Button size="sm" type="button" onClick={() => move(index, -1)}>Up</Button>
              <Button size="sm" type="button" onClick={() => move(index, 1)}>Down</Button>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function PreferencesPage() {
  const { state, api } = useDemo()
  const [settings, setSettings] = useState(state.settings)
  return (
    <div>
      <PageHeader title="Store preferences" actions={<Button variant="primary" onClick={() => api.saveSettings(settings)}>Save preferences</Button>} />
      <div className="grid max-w-xl gap-3">
        <Field label="Homepage title"><input className={controlClass()} value={settings.homepageTitle} onChange={(event) => setSettings({ ...settings, homepageTitle: event.target.value })} /></Field>
        <Field label="Meta description"><textarea className="min-h-20 w-full rounded-md border border-line px-2 py-2 text-sm" value={settings.metaDescription} onChange={(event) => setSettings({ ...settings, metaDescription: event.target.value })} /></Field>
      </div>
    </div>
  )
}

function RateFields({ title, rates, onChange }: { title: string; rates: Record<ShippingZone, number>; onChange: (rates: Record<ShippingZone, number>) => void }) {
  return (
    <fieldset className="rounded-lg border border-line bg-white p-3">
      <legend className="px-1 text-sm font-medium">{title}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {shippingZones.map((zone) => (
          <label key={zone.id} className="text-sm">{zone.label}
            <input className={controlClass()} type="number" min={0} step="1" value={(rates[zone.id] ?? 0) / 100} onChange={(event) => onChange({ ...rates, [zone.id]: Math.round(Number(event.target.value || 0) * 100) })} />
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function SettingsPage() {
  const { state, api } = useDemo()
  const params = useParams()
  const section = params.section ?? 'general'
  const [settings, setSettings] = useState<StoreSettings>({ ...state.settings, placeholderProductPhotos: state.settings.placeholderProductPhotos !== false })
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const save = () => api.saveSettings(settings)
  return (
    <div>
      <PageHeader title={section === 'users' ? 'Users and permissions' : section === 'payments' ? 'Payment configuration' : section === 'shipping' ? 'Shipping and delivery' : section === 'policies' ? 'Store policies' : 'General store information'} actions={section === 'users' ? null : <Button variant="primary" onClick={save}>Save</Button>} />
      {section === 'general' ? (
        <div className="grid max-w-2xl gap-3">
          <Field label="Legal name"><input className={controlClass()} value={settings.legalName} onChange={(event) => setSettings({ ...settings, legalName: event.target.value })} /></Field>
          <Field label="Trade name"><input className={controlClass()} value={settings.tradeName} onChange={(event) => setSettings({ ...settings, tradeName: event.target.value })} /></Field>
          <Field label="Email"><input className={controlClass()} value={settings.email} onChange={(event) => setSettings({ ...settings, email: event.target.value })} /></Field>
          <Field label="Phone"><input className={controlClass()} value={settings.phone} onChange={(event) => setSettings({ ...settings, phone: event.target.value })} /></Field>
          <div className="grid gap-3">
            <p className="text-sm font-medium">Branches</p>
            <p className="text-xs text-muted">These names and addresses appear in the storefront footer.</p>
            {(settings.branches ?? []).map((branch, index) => (
              <div key={branch.id} className="grid gap-2 rounded-md border border-line p-3">
                <Field label="Name"><input className={controlClass()} value={branch.name} onChange={(event) => {
                  const branches = settings.branches.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item)
                  setSettings({ ...settings, branches, address: branches.map((item) => `${item.name} — ${item.address}`).join('\n') })
                }} /></Field>
                <Field label="Address"><input className={controlClass()} value={branch.address} onChange={(event) => {
                  const branches = settings.branches.map((item, itemIndex) => itemIndex === index ? { ...item, address: event.target.value } : item)
                  setSettings({ ...settings, branches, address: branches.map((item) => `${item.name} — ${item.address}`).join('\n') })
                }} /></Field>
              </div>
            ))}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={settings.placeholderProductPhotos} onChange={(event) => setSettings({ ...settings, placeholderProductPhotos: event.target.checked })} />
            <span>Show product photos on the category row and the product lineup.</span>
          </label>
          <p className="text-sm text-muted">Timezone {settings.timezone}. Currency {settings.currency}. Stock policy: on-hand falls only when an order is fulfilled.</p>
        </div>
      ) : null}
      {section === 'users' ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted">Store accounts.</p>
          <ul className="grid gap-2">
            {state.users.map((user) => (
              <li key={user.id} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
                <span className="font-medium">{user.name}</span> · {user.email} · {user.role}
                <span className="block text-xs text-muted">{user.note}</span>
              </li>
            ))}
          </ul>
          <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); api.addUser(name, email); setName(''); setEmail('') }}>
            <input aria-label="Name" className={`${controlClass()} w-48`} placeholder="Name" value={name} onChange={(event) => setName(event.target.value)} />
            <input aria-label="Email" className={`${controlClass()} w-64`} placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
            <Button type="submit">Add user</Button>
          </form>
          <Panel title="Permission matrix">
            <table className="w-full text-left text-sm">
              <thead><tr><th className="py-1 font-medium">Area</th><th className="py-1 font-medium">Customer</th><th className="py-1 font-medium">Admin</th></tr></thead>
              <tbody>
                <tr className="border-t border-line"><td className="py-1">Own orders</td><td>Read</td><td>Manage</td></tr>
                <tr className="border-t border-line"><td className="py-1">Catalog cost and notes</td><td>None</td><td>Manage</td></tr>
                <tr className="border-t border-line"><td className="py-1">Published storefront</td><td>Read</td><td>Publish</td></tr>
              </tbody>
            </table>
          </Panel>
        </div>
      ) : null}
      {section === 'payments' ? (
        <div className="grid max-w-2xl gap-3">
          <p className="text-sm">No payment gateway is connected. Customers are not charged from this screen.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.codEnabled} onChange={(event) => setSettings({ ...settings, codEnabled: event.target.checked })} /> Cash on delivery</label>
          <Field label="Bank transfer instructions"><textarea className="min-h-20 w-full rounded-md border border-line px-2 py-2 text-sm" value={settings.bankInstructions} onChange={(event) => setSettings({ ...settings, bankInstructions: event.target.value })} /></Field>
          <Field label="E-wallet instructions"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={settings.eWalletInstructions} onChange={(event) => setSettings({ ...settings, eWalletInstructions: event.target.value })} /></Field>
          <Field label="Card note"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={settings.cardManualNote} onChange={(event) => setSettings({ ...settings, cardManualNote: event.target.value })} /></Field>
          <div className="text-sm">
            <span className="mb-1 block font-medium">Owner payment QR</span>
            <input
              type="file"
              accept="image/*"
              aria-label="Owner payment QR"
              className="block w-full text-sm"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                void readImageFile(file, 640).then((src) => setSettings({ ...settings, paymentQr: src }))
              }}
            />
            {settings.paymentQr ? (
              <span className="mt-2 flex items-center gap-3">
                <img src={settings.paymentQr} alt="Owner payment QR" className="h-28 w-28 rounded-md border border-line object-contain" />
                <Button type="button" onClick={() => setSettings({ ...settings, paymentQr: '' })}>Remove QR</Button>
              </span>
            ) : <span className="mt-1 block text-xs text-muted">Shown at checkout when the customer chooses bank transfer or e-wallet.</span>}
          </div>
        </div>
      ) : null}
      {section === 'shipping' ? (
        <div className="grid max-w-2xl gap-4">
          <p className="text-sm text-muted">J&T starts from the January 2025 Mindanao-origin schedule for 500 g–1 kg. LBC starts from published domestic figures: ₱155 inside Mindanao and ₱335 to Manila, Luzon, Visayas, and island routes. Change any amount if the branch quotes differently. Delivery is free from ₱50,000.</p>
          <RateFields title="J&T Express (pesos)" rates={settings.jntRates ?? defaultJntRates} onChange={(jntRates) => setSettings({ ...settings, jntRates })} />
          <RateFields title="LBC (pesos)" rates={settings.lbcRates ?? defaultLbcRates} onChange={(lbcRates) => setSettings({ ...settings, lbcRates })} />
          <Field label="Free delivery from (pesos)"><input className={controlClass()} type="number" value={settings.freeDeliveryThresholdCentavos / 100} onChange={(event) => setSettings({ ...settings, freeDeliveryThresholdCentavos: Math.round(Number(event.target.value) * 100) })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.pickupEnabled} onChange={(event) => setSettings({ ...settings, pickupEnabled: event.target.checked })} /> Store pickup</label>
          <Field label="Pickup note"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={settings.pickupNote} onChange={(event) => setSettings({ ...settings, pickupNote: event.target.value })} /></Field>
        </div>
      ) : null}
      {section === 'policies' ? (
        <ul className="grid gap-2">
          {state.pages.filter((page) => page.policy).map((page) => (
            <li key={page.id} className="rounded-lg border border-line bg-white px-3 py-3 text-sm">
              <Link className="font-medium text-brand" to={`/admin/online-store/pages/${page.id}`}>{page.title}</Link>
              <p className="text-muted">{page.status === 'published' ? 'Published' : 'Draft'}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
