import { useState } from 'react'
import { formatMoney } from '../../domain/commerce'
import type { Order } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'
import { Button, Field, controlClass } from '../../components/admin/ui'

export function FulfillmentForm({ order }: { order: Order }) {
  const { api } = useDemo()
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [courier, setCourier] = useState('Store rider (manual)')
  const [trackingNumber, setTrackingNumber] = useState('')
  const [trackingUrl, setTrackingUrl] = useState('')
  const [shippedAt, setShippedAt] = useState('')
  const [note, setNote] = useState('')
  const [key, setKey] = useState(() => crypto.randomUUID())

  const submit = () => {
    const result = api.fulfill({
      orderId: order.id,
      idempotencyKey: key,
      lines: order.items.map((item) => ({ orderItemId: item.id, quantity: quantities[item.id] ?? 0 })),
      courier,
      trackingNumber,
      trackingUrl,
      shippedAt: shippedAt ? new Date(shippedAt).toISOString() : null,
      note,
      at: new Date().toISOString(),
    })
    if (result.ok) {
      setQuantities({})
      setTrackingNumber('')
      setNote('')
      setKey(crypto.randomUUID())
    }
  }

  return (
    <div className="grid gap-3">
      {order.fulfillmentHold ? <p className="text-sm text-amber-900">This order is on hold. Release the hold before packing items.</p> : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-xs uppercase text-muted">
            <tr>
              <th className="py-1 font-medium">Item</th>
              <th className="py-1 font-medium">Remaining</th>
              <th className="py-1 font-medium">Fulfill</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => {
              const remaining = item.quantity - item.fulfilledQty
              return (
                <tr key={item.id} className="border-t border-line">
                  <td className="py-2">
                    {item.title}
                    <span className="block text-xs text-muted">{item.variantLabel} · {formatMoney(item.unitPriceCentavos)}</span>
                  </td>
                  <td>{remaining}</td>
                  <td>
                    <input
                      aria-label={`Quantity to fulfill for ${item.title}`}
                      type="number"
                      min={0}
                      max={remaining}
                      value={quantities[item.id] ?? 0}
                      disabled={remaining === 0}
                      onChange={(event) => setQuantities((current) => ({ ...current, [item.id]: Number(event.target.value) }))}
                      className="h-8 w-20 rounded-md border border-line px-2"
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Courier">
          <input className={controlClass()} value={courier} onChange={(event) => setCourier(event.target.value)} />
        </Field>
        <Field label="Tracking number">
          <input className={controlClass()} value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} />
        </Field>
        <Field label="Tracking URL" hint="Optional. Stored as text only.">
          <input className={controlClass()} value={trackingUrl} onChange={(event) => setTrackingUrl(event.target.value)} />
        </Field>
        <Field label="Ship date">
          <input className={controlClass()} type="datetime-local" value={shippedAt} onChange={(event) => setShippedAt(event.target.value)} />
        </Field>
      </div>
      <Field label="Packing note">
        <textarea className="min-h-16 w-full rounded-md border border-line px-2.5 py-2 text-sm" value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <div>
        <Button variant="primary" onClick={submit}>Create fulfillment</Button>
      </div>
    </div>
  )
}
