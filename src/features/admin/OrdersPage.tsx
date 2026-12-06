import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDateTime, formatMoney, matchOrderTab, orderBuyerName } from '../../domain/commerce'
import type { FulfillmentStatus, Order, OrderTab, PaymentStatus } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'
import { FulfillmentBadge, PaymentBadge, deliveryLabel } from '../../components/admin/status'
import { Button, Dialog, Empty, PageHeader, Tabs, controlClass } from '../../components/admin/ui'

const tabs: OrderTab[] = ['all', 'open', 'unfulfilled', 'unpaid', 'completed', 'cancelled', 'archived']

export function OrdersPage() {
  const { state, api } = useDemo()
  const [tab, setTab] = useState<OrderTab>('all')
  const [search, setSearch] = useState('')
  const [payment, setPayment] = useState<'any' | PaymentStatus>('any')
  const [fulfillment, setFulfillment] = useState<'any' | FulfillmentStatus>('any')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'total_desc' | 'customer'>('newest')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])
  const [confirmPay, setConfirmPay] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const pageSize = 6

  const applyView = (view: (typeof state.savedViews)[number]) => {
    setTab(view.tab)
    setPayment(view.payment)
    setFulfillment(view.fulfillment)
    setFrom(view.from)
    setTo(view.to)
    setPage(1)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const rows = state.orders.filter((order) => {
      if (!matchOrderTab(order, tab)) return false
      if (payment !== 'any' && order.paymentStatus !== payment) return false
      if (fulfillment !== 'any' && order.fulfillmentStatus !== fulfillment) return false
      if (from && new Date(order.createdAt) < new Date(`${from}T00:00:00+08:00`)) return false
      if (to && new Date(order.createdAt) > new Date(`${to}T23:59:59+08:00`)) return false
      if (!q) return true
      const name = orderBuyerName(state, order).toLowerCase()
      const email = order.shipping.email.trim().toLowerCase()
      return order.number.toLowerCase().includes(q) || name.includes(q) || (email && email.includes(q)) || order.items.some((item) => item.sku.toLowerCase().includes(q))
    })
    return rows.sort((a, b) => {
      if (sort === 'oldest') return a.createdAt.localeCompare(b.createdAt)
      if (sort === 'total_desc') return b.totalCentavos - a.totalCentavos
      if (sort === 'customer') return orderBuyerName(state, a).localeCompare(orderBuyerName(state, b))
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [state, tab, search, payment, fulfillment, from, to, sort])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const view = filtered.slice((page - 1) * pageSize, page * pageSize)
  const allChecked = view.length > 0 && view.every((order) => selected.includes(order.id))

  const exportCsv = () => {
    const header = ['record_type', 'order', 'date', 'customer', 'channel', 'total', 'payment', 'fulfillment', 'items', 'delivery']
    const lines = filtered.map((order) => [
      'order',
      order.number,
      order.createdAt,
      orderBuyerName(state, order),
      order.channel === 'wholesale' ? 'Wholesale' : 'Online Store',
      (order.totalCentavos / 100).toFixed(2),
      order.paymentStatus,
      order.fulfillmentStatus,
      String(order.items.reduce((sum, item) => sum + item.quantity, 0)),
      order.deliveryMethod,
    ])
    const csv = [header, ...lines].map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'mayan-gadget-orders-demo.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Payment and fulfillment stay separate. Cash on delivery can be fulfilled before it is marked paid."
        actions={
          <>
            <Button onClick={exportCsv}>Export view</Button>
            <Button onClick={() => setConfirmArchive(true)} disabled={selected.length === 0}>Archive</Button>
            <Button variant="primary" onClick={() => setConfirmPay(true)} disabled={selected.length === 0}>Mark paid</Button>
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={(id) => { setTab(id as OrderTab); setPage(1); setSelected([]) }}
        tabs={tabs.map((id) => ({ id, label: id[0].toUpperCase() + id.slice(1), count: state.orders.filter((order) => matchOrderTab(order, id)).length }))}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {state.savedViews.map((view) => (
          <button key={view.id} type="button" className="rounded-full border border-line bg-white px-2.5 py-1 text-xs" onClick={() => applyView(view)}>
            {view.name}
          </button>
        ))}
        <button
          type="button"
          className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-muted"
          onClick={() => {
            const name = window.prompt('Name this view')
            if (!name) return
            api.saveView({ id: crypto.randomUUID(), name, tab, payment, fulfillment, from, to })
          }}
        >
          Save view
        </button>
      </div>
      <div className="mt-3 grid gap-2 lg:grid-cols-6">
        <input className={controlClass('lg:col-span-2')} placeholder="Search number, customer, SKU" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} aria-label="Search orders" />
        <select className={controlClass()} aria-label="Payment filter" value={payment} onChange={(event) => setPayment(event.target.value as typeof payment)}>
          <option value="any">Any payment</option>
          {['pending', 'partially_paid', 'paid', 'partially_refunded', 'refunded', 'failed'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
        </select>
        <select className={controlClass()} aria-label="Fulfillment filter" value={fulfillment} onChange={(event) => setFulfillment(event.target.value as typeof fulfillment)}>
          <option value="any">Any fulfillment</option>
          {['unfulfilled', 'partially_fulfilled', 'fulfilled', 'on_hold'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
        </select>
        <input className={controlClass()} type="date" aria-label="From date" value={from} onChange={(event) => setFrom(event.target.value)} />
        <input className={controlClass()} type="date" aria-label="To date" value={to} onChange={(event) => setTo(event.target.value)} />
      </div>
      <div className="mt-2">
        <label className="text-sm text-muted">
          Sort
          <select className="ml-2 h-8 rounded-md border border-line bg-white px-2" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="total_desc">Highest total</option>
            <option value="customer">Customer</option>
          </select>
        </label>
      </div>
      {filtered.length === 0 ? <div className="mt-4"><Empty title="No orders in this view" body="Clear a filter or switch tabs." /></div> : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="sticky top-0 bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2"><input type="checkbox" aria-label="Select visible orders" checked={allChecked} onChange={(event) => setSelected(event.target.checked ? Array.from(new Set([...selected, ...view.map((order) => order.id)])) : selected.filter((id) => !view.some((order) => order.id === id)))} /></th>
                <th className="px-3 py-2 font-medium">Order</th>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Customer</th>
                <th className="px-3 py-2 font-medium">Channel</th>
                <th className="px-3 py-2 font-medium">Total</th>
                <th className="px-3 py-2 font-medium">Payment</th>
                <th className="px-3 py-2 font-medium">Fulfillment</th>
                <th className="px-3 py-2 font-medium">Items</th>
                <th className="px-3 py-2 font-medium">Delivery</th>
              </tr>
            </thead>
            <tbody>
              {view.map((order) => (
                <Row key={order.id} order={order} selected={selected.includes(order.id)} onToggle={() => setSelected((current) => current.includes(order.id) ? current.filter((id) => id !== order.id) : [...current, order.id])} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between text-sm">
        <p className="text-muted">{filtered.length} orders</p>
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
          <span>Page {Math.min(page, pages)} of {pages}</span>
          <Button size="sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </div>
      </div>
      {confirmPay ? (
        <Dialog title="Mark selected orders paid" onClose={() => setConfirmPay(false)}>
          <p className="text-sm">Confirmed payments will cover each open balance. Fulfillment will not change. Orders that are already paid, cancelled, or archived are skipped.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setConfirmPay(false)}>Back</Button>
            <Button variant="primary" onClick={() => { selected.forEach((id) => api.markPaid(id)); setConfirmPay(false); setSelected([]) }}>Confirm payment</Button>
          </div>
        </Dialog>
      ) : null}
      {confirmArchive ? (
        <Dialog title="Archive selected orders" onClose={() => setConfirmArchive(false)}>
          <p className="text-sm">Archiving hides an order from the open queue. It does not cancel, refund, or restock.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setConfirmArchive(false)}>Back</Button>
            <Button variant="danger" onClick={() => { api.archive(selected); setConfirmArchive(false); setSelected([]) }}>Archive</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}

function Row({ order, selected, onToggle }: { order: Order; selected: boolean; onToggle: () => void }) {
  const { state } = useDemo()
  const items = order.items.reduce((sum, item) => sum + item.quantity, 0)
  return (
    <tr className="border-t border-line hover:bg-canvas/60">
      <td className="px-3 py-2"><input type="checkbox" aria-label={`Select ${order.number}`} checked={selected} onChange={onToggle} /></td>
      <td className="px-3 py-2"><Link className="font-medium text-brand" to={`/admin/orders/${order.id}`}>{order.number}</Link></td>
      <td className="px-3 py-2 whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
      <td className="px-3 py-2">{orderBuyerName(state, order)}</td>
      <td className="px-3 py-2">{order.channel === 'wholesale' ? 'Wholesale' : 'Online Store'}</td>
      <td className="px-3 py-2 tabular-nums">{formatMoney(order.totalCentavos)}</td>
      <td className="px-3 py-2"><PaymentBadge status={order.paymentStatus} /></td>
      <td className="px-3 py-2"><FulfillmentBadge status={order.fulfillmentStatus} /></td>
      <td className="px-3 py-2">{items}</td>
      <td className="px-3 py-2">{deliveryLabel(order.deliveryMethod)}</td>
    </tr>
  )
}
