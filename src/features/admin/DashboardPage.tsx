import { Link } from 'react-router-dom'
import { customerName, formatMoney } from '../../domain/commerce'
import { attentionOrders, bestSellers, confirmedSales, lowStock, percentChange, placedOrders, salesWindow } from '../../domain/metrics'
import { useDemo } from '../../demo/DemoProvider'
import { FulfillmentBadge, PaymentBadge } from '../../components/admin/status'
import { PageHeader, Panel } from '../../components/admin/ui'

export function DashboardPage() {
  const { state } = useDemo()
  const window = salesWindow()
  const sales = confirmedSales(state.orders, window.currentStart, window.currentEnd)
  const previous = confirmedSales(state.orders, window.previousStart, window.previousEnd)
  const orders = placedOrders(state.orders, window.currentStart, window.currentEnd)
  const previousOrders = placedOrders(state.orders, window.previousStart, window.previousEnd)
  const salesDelta = percentChange(sales, previous)
  const orderDelta = percentChange(orders, previousOrders)
  const open = state.orders.filter((order) => order.orderStatus === 'open').length
  const attention = attentionOrders(state)
  const sellers = bestSellers(state)
  const lows = lowStock(state)
  const activity = state.orders
    .flatMap((order) => order.events.map((event) => ({ ...event, orderId: order.id, number: order.number })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6)

  return (
    <div>
      <PageHeader title="Overview" description="Confirmed sales, open orders, and catalog signals." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Confirmed sales" value={formatMoney(sales)} note={salesDelta === null ? 'No prior-week baseline' : `${salesDelta}% vs prior 7 days`} />
        <Metric label="Orders placed" value={String(orders)} note={orderDelta === null ? 'No prior-week baseline' : `${orderDelta}% vs prior 7 days`} />
        <Metric label="Open orders" value={String(open)} note={`${attention.length} need attention`} />
        <Metric label="Low stock variants" value={String(lows.length)} note="On-hand at or below the threshold" />
      </div>
      <p className="mt-2 text-xs text-muted">Window {window.currentStart} to {window.currentEnd} Asia/Manila, excluding the end date. Pending cash on delivery is not included in confirmed sales.</p>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <Panel title="Orders requiring attention">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 font-medium">Order</th>
                  <th className="py-2 font-medium">Customer</th>
                  <th className="py-2 font-medium">Payment</th>
                  <th className="py-2 font-medium">Fulfillment</th>
                </tr>
              </thead>
              <tbody>
                {attention.slice(0, 6).map((order) => (
                  <tr key={order.id} className="border-t border-line">
                    <td className="py-2"><Link className="font-medium text-brand" to={`/admin/orders/${order.id}`}>{order.number}</Link></td>
                    <td>{customerName(state, order.customerId)}</td>
                    <td><PaymentBadge status={order.paymentStatus} /></td>
                    <td><FulfillmentBadge status={order.fulfillmentStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Recent activity">
          <ul className="grid gap-3">
            {activity.map((event) => (
              <li key={event.id}>
                <Link to={`/admin/orders/${event.orderId}`} className="text-sm font-medium text-brand">{event.number}</Link>
                <p className="text-sm">{event.message}</p>
                <p className="text-xs text-muted">{event.actor}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Best-selling products">
          <ul className="grid gap-2">
            {sellers.map((seller) => (
              <li key={seller.productId} className="flex items-center justify-between text-sm">
                <span>{seller.title}</span>
                <span className="text-muted">{seller.quantity} sold</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Low stock">
          <ul className="grid gap-2">
            {lows.map(({ product, variant }) => (
              <li key={variant.id} className="flex items-center justify-between gap-3 text-sm">
                <span>{product.title}<span className="block text-xs text-muted">{variant.sku}</span></span>
                <span>{variant.stockQty} on hand</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className="rounded-lg border border-line bg-white px-3 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{note}</p>
    </article>
  )
}
