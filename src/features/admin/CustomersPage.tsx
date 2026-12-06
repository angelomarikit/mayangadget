import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatDate, formatMoney, netPaid } from '../../domain/commerce'
import type { CustomerKind } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'
import { OrderBadge, PaymentBadge } from '../../components/admin/status'
import { Button, Field, PageHeader, Panel, controlClass } from '../../components/admin/ui'

function spend(orders: ReturnType<typeof useDemo>['state']['orders']) {
  return orders.reduce((sum, order) => (order.orderStatus === 'cancelled' ? sum : sum + netPaid(order)), 0)
}

export function CustomersPage() {
  const { state } = useDemo()
  const [search, setSearch] = useState('')
  const rows = state.customers.filter((customer) => {
    const q = search.trim().toLowerCase()
    return !q || customer.name.toLowerCase().includes(q) || customer.email.toLowerCase().includes(q)
  })
  return (
    <div>
      <PageHeader title="Customers" description="Customer directory." />
      <input className={`${controlClass()} max-w-sm`} aria-label="Search customers" placeholder="Search name or email" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-canvas text-xs uppercase text-muted">
            <tr><th className="px-3 py-2 font-medium">Customer</th><th className="px-3 py-2 font-medium">Account</th><th className="px-3 py-2 font-medium">Registered</th><th className="px-3 py-2 font-medium">Orders</th><th className="px-3 py-2 font-medium">Confirmed spend</th><th className="px-3 py-2 font-medium">Last order</th></tr>
          </thead>
          <tbody>
            {rows.map((customer) => {
              const orders = state.orders.filter((order) => order.customerId === customer.id)
              const last = orders.map((order) => order.createdAt).sort().at(-1)
              return (
                <tr key={customer.id} className="border-t border-line">
                  <td className="px-3 py-2"><Link className="font-medium text-brand" to={`/admin/customers/${customer.id}`}>{customer.name}</Link><span className="block text-xs text-muted">{customer.email} · {customer.phone}</span></td>
                  <td className="px-3 py-2">{customer.kind === 'wholesale' ? 'Wholesale' : 'Retail'}</td>
                  <td className="px-3 py-2">{formatDate(customer.registeredAt)}</td>
                  <td className="px-3 py-2">{orders.length}</td>
                  <td className="px-3 py-2">{formatMoney(spend(orders))}</td>
                  <td className="px-3 py-2">{last ? formatDate(last) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function CustomerHistoryPage() {
  const { state } = useDemo()
  const rows = useMemo(() => [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state.orders])
  return (
    <div>
      <PageHeader title="Customer order history" description="Orders grouped with the customer who placed them." />
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-canvas text-xs uppercase text-muted"><tr><th className="px-3 py-2 font-medium">Customer</th><th className="px-3 py-2 font-medium">Order</th><th className="px-3 py-2 font-medium">Total</th><th className="px-3 py-2 font-medium">Status</th></tr></thead>
          <tbody>
            {rows.map((order) => (
              <tr key={order.id} className="border-t border-line">
                <td className="px-3 py-2"><Link className="text-brand" to={`/admin/customers/${order.customerId}`}>{state.customers.find((customer) => customer.id === order.customerId)?.name}</Link></td>
                <td className="px-3 py-2"><Link className="text-brand" to={`/admin/orders/${order.id}`}>{order.number}</Link><span className="block text-xs text-muted">{formatDate(order.createdAt)}</span></td>
                <td className="px-3 py-2">{formatMoney(order.totalCentavos)}</td>
                <td className="px-3 py-2"><OrderBadge status={order.orderStatus} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function CustomerDetailPage() {
  const { customerId } = useParams()
  const { state, api } = useDemo()
  const customer = state.customers.find((item) => item.id === customerId)
  const [note, setNote] = useState('')
  if (!customer) return <p>We could not find that customer.</p>
  const orders = state.orders.filter((order) => order.customerId === customer.id)
  return (
    <div>
      <PageHeader title={customer.name} description={`${customer.email} · ${customer.phone} · Registered ${formatDate(customer.registeredAt)} · ${customer.kind === 'wholesale' ? 'Wholesale' : 'Retail'}`} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Order history">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs uppercase text-muted"><tr><th className="py-1 font-medium">Order</th><th className="py-1 font-medium">Total</th><th className="py-1 font-medium">Payment</th><th className="py-1 font-medium">Order</th></tr></thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-t border-line">
                    <td className="py-2"><Link className="text-brand" to={`/admin/orders/${order.id}`}>{order.number}</Link><span className="block text-xs text-muted">{formatDate(order.createdAt)}</span></td>
                    <td>{formatMoney(order.totalCentavos)}</td>
                    <td><PaymentBadge status={order.paymentStatus} /></td>
                    <td><OrderBadge status={order.orderStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm">Confirmed spend {formatMoney(spend(orders))}</p>
        </Panel>
        <div className="grid content-start gap-4">
          <Panel title="Buying account">
            <Field label="Price tier">
              <select className={controlClass()} value={customer.kind} onChange={(event) => api.setCustomerKind(customer.id, event.target.value as CustomerKind)}>
                <option value="retail">Retail</option>
                <option value="wholesale">Wholesale</option>
              </select>
            </Field>
            <p className="mt-2 text-xs text-muted">Wholesale orders use the working dealer price and must meet each variant’s minimum quantity. Changing the tier does not rewrite existing orders.</p>
          </Panel>
          <Panel title="Delivery information">
            <p className="text-sm">{customer.address.name}<br />{customer.address.line1}<br />{customer.address.city}, {customer.address.region} {customer.address.postal}<br />{customer.address.phone}</p>
          </Panel>
          <Panel title="Internal notes">
            <ul className="grid gap-2 text-sm">{customer.notes.map((item) => <li key={item.id}>{item.body}</li>)}</ul>
            <form className="mt-3 grid gap-2" onSubmit={(event) => { event.preventDefault(); api.addCustomerNote(customer.id, note); setNote('') }}>
              <Field label="Add note"><textarea className="min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={note} onChange={(event) => setNote(event.target.value)} /></Field>
              <Button type="submit" variant="primary">Save note</Button>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  )
}
