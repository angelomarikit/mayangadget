import { useState } from 'react'
import { Link } from 'react-router-dom'
import { customerName, formatMoney } from '../../domain/commerce'
import { useDemo } from '../../demo/DemoProvider'
import { FulfillmentBadge } from '../../components/admin/status'
import { Empty, PageHeader, Panel } from '../../components/admin/ui'
import { FulfillmentForm } from './FulfillmentForm'

export function FulfillmentPage() {
  const { state } = useDemo()
  const queue = state.orders.filter((order) => order.orderStatus === 'open' && order.fulfillmentStatus !== 'fulfilled')
  const [selected, setSelected] = useState(queue[0]?.id ?? '')
  const order = state.orders.find((item) => item.id === selected) ?? queue[0]
  return (
    <div>
      <PageHeader title="Fulfillment" description="Pack part of an order or all of it. Stock is reduced here, and only here. Quantities cannot exceed what remains, and the same fulfillment key cannot reduce stock twice." />
      {queue.length === 0 ? <Empty title="Nothing is waiting to pack" body="Open orders that are unfulfilled, partial, or on hold will show up here." /> : (
        <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="grid content-start gap-2">
            {queue.map((item) => (
              <button key={item.id} type="button" onClick={() => setSelected(item.id)} className={`rounded-lg border px-3 py-2 text-left ${order?.id === item.id ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`}>
                <span className="block text-sm font-medium">{item.number}</span>
                <span className="block text-xs text-muted">{customerName(state, item.customerId)} · {formatMoney(item.totalCentavos)}</span>
                <span className="mt-1 inline-flex"><FulfillmentBadge status={item.fulfillmentStatus} /></span>
              </button>
            ))}
          </div>
          {order ? (
            <Panel title={order.number} action={<Link className="text-sm text-brand" to={`/admin/orders/${order.id}`}>Order details</Link>}>
              <FulfillmentForm order={order} />
              <h3 className="mt-6 text-sm font-semibold">History</h3>
              {order.fulfillments.length === 0 ? <p className="mt-2 text-sm text-muted">No fulfillments recorded.</p> : (
                <ul className="mt-2 grid gap-2 text-sm">
                  {order.fulfillments.map((fulfillment) => (
                    <li key={fulfillment.id} className="rounded-md border border-line px-3 py-2">
                      {fulfillment.items.length} line{fulfillment.items.length === 1 ? '' : 's'} · {fulfillment.shipment.status.replaceAll('_', ' ')} · {fulfillment.shipment.trackingNumber || 'no tracking'}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ) : null}
        </div>
      )}
    </div>
  )
}
