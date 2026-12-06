import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { OrderLineThumb } from '../../components/admin/OrderLineThumb'
import { FulfillmentBadge, OrderBadge, PaymentBadge, ShipmentBadge, deliveryLabel, shipmentLabel } from '../../components/admin/status'
import { Button, Dialog, Field, PageHeader, Panel, controlClass, pesosToCentavos } from '../../components/admin/ui'
import { canCancelOrder, formatDateTime, formatMoney, netPaid, orderBuyerEmail, orderBuyerName, orderBuyerPhone, orderCancelBlockedMessage, outstanding } from '../../domain/commerce'
import type { ShipmentStatus } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'
import { shippingZones } from '../../domain/shipping'
import { PaymentProofImage } from '../../components/admin/PaymentProofImage'
import { FulfillmentForm } from './FulfillmentForm'

export function OrderDetailPage() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { state, api } = useDemo()
  const order = state.orders.find((item) => item.id === orderId)
  const [fulfillOpen, setFulfillOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [partialOpen, setPartialOpen] = useState(false)
  const [refundOpen, setRefundOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  if (!order) return <p>We could not find that order.</p>
  const customer = state.customers.find((item) => item.id === order.customerId)
  const due = outstanding(order)
  const cancelAllowed = canCancelOrder(order)
  const cancelBlocked = orderCancelBlockedMessage(order)

  return (
    <article className="print-root">
      <PageHeader
        title={order.number}
        description={`${formatDateTime(order.createdAt)} · Online Store`}
        meta={<><OrderBadge status={order.orderStatus} /><PaymentBadge status={order.paymentStatus} /><FulfillmentBadge status={order.fulfillmentStatus} /></>}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setPayOpen(true)} disabled={due <= 0 || order.orderStatus === 'cancelled' || order.orderStatus === 'archived'}>Mark as paid</Button>
            <Button onClick={() => setPartialOpen(true)}>Record partial payment</Button>
            <Button onClick={() => setFulfillOpen(true)}>Fulfill items</Button>
            <Button onClick={() => api.hold(order.id, !order.fulfillmentHold)}>{order.fulfillmentHold ? 'Release hold' : 'Hold fulfillment'}</Button>
            <Button onClick={() => setRefundOpen(true)}>Record refund</Button>
            {order.orderStatus === 'open' ? <Button onClick={() => api.complete(order.id)}>Complete order</Button> : null}
            {order.orderStatus === 'archived' ? <Button onClick={() => api.unarchive(order.id)}>Restore</Button> : <Button onClick={() => api.archive([order.id])}>Archive</Button>}
            {cancelAllowed ? (
              <Button
                variant="danger"
                onClick={() => {
                  setCancelError('')
                  setCancelOpen(true)
                }}
              >
                Cancel order
              </Button>
            ) : null}
            <Button onClick={() => window.print()}>Print summary</Button>
            <Button onClick={() => setNoteOpen(true)}>Add note</Button>
            <Button
              variant="danger"
              onClick={() => {
                setDeleteConfirm('')
                setDeleteOpen(true)
              }}
            >
              Delete order
            </Button>
          </div>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-4">
          <Panel title="Items">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs uppercase text-muted">
                  <tr>
                    <th className="py-1 font-medium">Product</th>
                    <th className="py-1 font-medium">Price</th>
                    <th className="py-1 font-medium">Qty</th>
                    <th className="py-1 font-medium">Fulfilled</th>
                    <th className="py-1 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id} className="border-t border-line">
                      <td className="py-2">
                        <div className="flex items-center gap-3">
                          <div className="flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-canvas">
                            <OrderLineThumb item={item} product={state.products.find((row) => row.id === item.productId)} />
                          </div>
                          <div>
                            <p className="font-medium">{item.title}</p>
                            <p className="text-xs text-muted">{item.variantLabel}</p>
                            <p className="text-xs text-muted">{item.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="tabular-nums">{formatMoney(item.unitPriceCentavos)}</td>
                      <td>{item.quantity}</td>
                      <td>{item.fulfilledQty}</td>
                      <td className="tabular-nums">{formatMoney(item.unitPriceCentavos * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Payment">
            <dl className="grid grid-cols-2 gap-y-1 text-sm sm:grid-cols-4">
              <div><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{formatMoney(order.subtotalCentavos)}</dd></div>
              <div><dt className="text-muted">Discounts</dt><dd className="tabular-nums">{formatMoney(order.discountCentavos)}</dd></div>
              <div><dt className="text-muted">Shipping</dt><dd className="tabular-nums">{formatMoney(order.shippingCentavos)}</dd></div>
              <div><dt className="text-muted">Total</dt><dd className="font-semibold tabular-nums">{formatMoney(order.totalCentavos)}</dd></div>
              <div><dt className="text-muted">Paid</dt><dd className="tabular-nums">{formatMoney(netPaid(order))}</dd></div>
              <div><dt className="text-muted">Outstanding</dt><dd className="tabular-nums">{formatMoney(due)}</dd></div>
            </dl>
            <ul className="mt-3 grid gap-2 text-sm">
              {order.payments.map((payment) => (
                <li key={payment.id} className="border-t border-line py-2">
                  <div className="flex justify-between gap-3">
                    <span>{payment.entryType === 'refund' ? 'Refund' : 'Charge'} · {payment.method.replaceAll('_', ' ')} · {payment.state}</span>
                    <span className="tabular-nums">{formatMoney(payment.amountCentavos)}</span>
                  </div>
                  {payment.proof ? <PaymentProofImage proof={payment.proof} /> : null}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Fulfillment">
            {order.fulfillments.length === 0 ? <p className="text-sm text-muted">No fulfillments yet.</p> : null}
            <div className="grid gap-3">
              {order.fulfillments.map((fulfillment) => (
                <div key={fulfillment.id} className="rounded-md border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShipmentBadge status={fulfillment.shipment.status} />
                    <span className="text-sm">{fulfillment.shipment.courier || 'No courier yet'}</span>
                    <span className="text-xs text-muted">{formatDateTime(fulfillment.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm">Tracking {fulfillment.shipment.trackingNumber || 'not entered'}</p>
                  {fulfillment.shipment.trackingUrl ? <p className="text-xs text-muted break-all">{fulfillment.shipment.trackingUrl}</p> : null}
                  <ul className="mt-2 text-sm text-muted">
                    {fulfillment.items.map((line) => {
                      const item = order.items.find((entry) => entry.id === line.orderItemId)
                      return <li key={line.orderItemId}>{item?.title} × {line.quantity}</li>
                    })}
                  </ul>
                  <div className="no-print mt-2 flex flex-wrap gap-2">
                    <label className="text-xs">
                      Delivery status
                      <select
                        className="ml-2 h-8 rounded-md border border-line px-2"
                        value={fulfillment.shipment.status}
                        aria-label="Delivery status"
                        onChange={(event) => api.updateShipment(fulfillment.id, { status: event.target.value as ShipmentStatus })}
                      >
                        {Object.keys(shipmentLabel).map((status) => <option key={status} value={status}>{shipmentLabel[status as ShipmentStatus]}</option>)}
                      </select>
                    </label>
                    <TrackingEditor fulfillmentId={fulfillment.id} tracking={fulfillment.shipment.trackingNumber} url={fulfillment.shipment.trackingUrl} courier={fulfillment.shipment.courier} />
                  </div>
                </div>
              ))}
            </div>
            {fulfillOpen ? <div className="no-print mt-4 border-t border-line pt-4"><FulfillmentForm order={order} /></div> : null}
          </Panel>
          <Panel title="Activity">
            <ol className="grid gap-3">
              {[...order.events].reverse().map((event) => (
                <li key={event.id}>
                  <p className="text-sm">{event.message}</p>
                  <p className="text-xs text-muted">{event.actor} · {formatDateTime(event.at)}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="grid content-start gap-4">
          <Panel title="Customer">
            <p className="text-sm font-medium">{orderBuyerName(state, order)}</p>
            {orderBuyerEmail(order, customer) ? <p className="text-sm text-muted">{orderBuyerEmail(order, customer)}</p> : null}
            {orderBuyerPhone(order, customer) ? <p className="text-sm text-muted">{orderBuyerPhone(order, customer)}</p> : null}
            {customer ? <Link className="mt-2 inline-block text-sm text-brand" to={`/admin/customers/${customer.id}`}>Open profile</Link> : null}
          </Panel>
          <Panel title="Shipping">
            <AddressBlock address={order.shipping} />
            <p className="mt-2 text-xs text-muted">{deliveryLabel(order.deliveryMethod)}{order.shippingZone ? ` · ${shippingZones.find((zone) => zone.id === order.shippingZone)?.label ?? order.shippingZone}` : ''}</p>
          </Panel>
          <Panel title="Billing">
            <AddressBlock address={order.billing} />
          </Panel>
          <Panel title="Internal notes" action={<button type="button" className="no-print text-xs text-brand" onClick={() => setNoteOpen(true)}>Add</button>}>
            {order.notes.length === 0 ? <p className="text-sm text-muted">No notes.</p> : null}
            <ul className="grid gap-2">
              {order.notes.map((item) => <li key={item.id} className="text-sm">{item.body}</li>)}
            </ul>
          </Panel>
        </div>
      </div>
      {payOpen ? (
        <Dialog title="Mark as paid" onClose={() => setPayOpen(false)}>
          <p className="text-sm">Record {formatMoney(due)} as confirmed. This does not fulfill the order. Use this after cash on delivery is collected, or when a manual transfer is verified.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setPayOpen(false)}>Back</Button>
            <Button variant="primary" onClick={() => { api.markPaid(order.id); setPayOpen(false) }}>Confirm payment</Button>
          </div>
        </Dialog>
      ) : null}
      {partialOpen ? (
        <Dialog title="Record partial payment" onClose={() => setPartialOpen(false)}>
          <Field label="Amount in pesos" hint={`Outstanding ${formatMoney(due)}. Leave a remainder. No gateway is contacted.`}>
            <input className={controlClass()} value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setPartialOpen(false)}>Back</Button>
            <Button variant="primary" onClick={() => { const cents = pesosToCentavos(amount); if (cents === null) { api.notify('Enter a peso amount with up to two decimals.', 'error'); return } api.partialPay(order.id, cents); setPartialOpen(false) }}>Save payment</Button>
          </div>
        </Dialog>
      ) : null}
      {refundOpen ? (
        <Dialog title="Record a manual refund" onClose={() => setRefundOpen(false)}>
          <Field label="Amount in pesos" hint="This writes a refund row. It does not call a payment provider or unfulfill items.">
            <input className={controlClass()} value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setRefundOpen(false)}>Back</Button>
            <Button variant="danger" onClick={() => { const cents = pesosToCentavos(amount); if (cents === null) { api.notify('Enter a peso amount with up to two decimals.', 'error'); return } api.refund(order.id, cents); setRefundOpen(false) }}>Record refund</Button>
          </div>
        </Dialog>
      ) : null}
      {cancelOpen ? (
        <Dialog
          title="Cancel order"
          onClose={() => {
            setCancelOpen(false)
            setCancelError('')
          }}
        >
          {!cancelAllowed && cancelBlocked ? (
            <p className="text-sm text-red-800">{cancelBlocked}</p>
          ) : (
            <>
              <Field label="Reason">
                <textarea
                  className="min-h-20 w-full rounded-md border border-line px-2 py-2 text-sm"
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value)
                    if (cancelError) setCancelError('')
                  }}
                />
              </Field>
              {cancelError ? <p className="mt-2 text-sm text-red-800">{cancelError}</p> : null}
              <p className="mt-2 text-xs text-muted">Unfulfilled units return to stock once. Confirmed payments stay until you record a refund.</p>
            </>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <Button
              onClick={() => {
                setCancelOpen(false)
                setCancelError('')
              }}
            >
              Back
            </Button>
            {cancelAllowed ? (
              <Button
                variant="danger"
                onClick={() => {
                  if (reason.trim().length < 3) {
                    setCancelError('Enter a cancellation reason (at least 3 characters).')
                    return
                  }
                  const result = api.cancel(order.id, reason)
                  if (result.ok) {
                    setCancelOpen(false)
                    setReason('')
                    setCancelError('')
                  } else {
                    setCancelError(result.message)
                  }
                }}
              >
                Cancel order
              </Button>
            ) : null}
          </div>
        </Dialog>
      ) : null}
      {deleteOpen ? (
        <Dialog
          title="Delete order permanently"
          onClose={() => {
            setDeleteOpen(false)
            setDeleteConfirm('')
          }}
        >
          <p className="text-sm">
            This removes <span className="font-medium text-ink">{order.number}</span> from your store permanently, including payment rows and activity. Unfulfilled units are returned to stock. This cannot be undone.
          </p>
          {netPaid(order) > 0 ? (
            <p className="mt-2 text-sm text-red-800">
              This order has {formatMoney(netPaid(order))} recorded as paid. Deleting it does not refund the customer automatically.
            </p>
          ) : null}
          <div className="mt-3">
            <Field label={`Type ${order.number} to confirm`}>
              <input
                className={controlClass()}
                value={deleteConfirm}
                onChange={(event) => setDeleteConfirm(event.target.value)}
                autoComplete="off"
              />
            </Field>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              onClick={() => {
                setDeleteOpen(false)
                setDeleteConfirm('')
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={deleteConfirm.trim() !== order.number}
              onClick={() => {
                const result = api.deleteOrder(order.id)
                if (result.ok) {
                  setDeleteOpen(false)
                  navigate('/admin/orders')
                }
              }}
            >
              Delete order
            </Button>
          </div>
        </Dialog>
      ) : null}
      {noteOpen ? (
        <Dialog title="Internal note" onClose={() => setNoteOpen(false)}>
          <Field label="Note">
            <textarea className="min-h-20 w-full rounded-md border border-line px-2 py-2 text-sm" value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setNoteOpen(false)}>Back</Button>
            <Button variant="primary" onClick={() => { api.addNote(order.id, note); setNoteOpen(false); setNote('') }}>Save note</Button>
          </div>
        </Dialog>
      ) : null}
    </article>
  )
}

function AddressBlock({ address }: { address: { name: string; email?: string; phone: string; line1: string; city: string; region: string; postal: string } }) {
  return (
    <p className="text-sm">
      {address.name}
      {address.email?.trim() ? <><br />{address.email}</> : null}
      <br />{address.line1}<br />{address.city}, {address.region} {address.postal}<br />{address.phone}
    </p>
  )
}

function TrackingEditor({ fulfillmentId, tracking, url, courier }: { fulfillmentId: string; tracking: string; url: string; courier: string }) {
  const { api } = useDemo()
  const [open, setOpen] = useState(false)
  const [number, setNumber] = useState(tracking)
  const [link, setLink] = useState(url)
  const [rider, setRider] = useState(courier)
  if (!open) return <Button size="sm" onClick={() => setOpen(true)}>Add tracking</Button>
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); api.updateShipment(fulfillmentId, { trackingNumber: number, trackingUrl: link, courier: rider }); setOpen(false) }}>
      <label className="text-xs">Courier<input className="mt-1 block h-8 rounded-md border border-line px-2" value={rider} onChange={(event) => setRider(event.target.value)} /></label>
      <label className="text-xs">Number<input className="mt-1 block h-8 rounded-md border border-line px-2" value={number} onChange={(event) => setNumber(event.target.value)} /></label>
      <label className="text-xs">URL<input className="mt-1 block h-8 rounded-md border border-line px-2" value={link} onChange={(event) => setLink(event.target.value)} /></label>
      <Button size="sm" type="submit" variant="primary">Save tracking</Button>
    </form>
  )
}
