import type {
  CheckoutRequest,
  Customer,
  DeliveryMethod,
  DemoState,
  DeviceKind,
  DraftLine,
  DraftOrder,
  FulfillmentStatus,
  MutationResult,
  Order,
  OrderTab,
  PaymentStatus,
  Product,
  ProductInput,
  ShipmentStatus,
  Variant,
} from './types'
import { ACTOR } from './types'
import { resolveProductCollectionIds, uniqueIds } from './catalog'
import { courierFee, type ShippingZone } from './shipping'

export function formatMoney(centavos: number): string {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(centavos / 100)
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso))
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
  }).format(new Date(iso))
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function netPaid(order: Order): number {
  return order.payments.reduce((sum, payment) => {
    if (payment.state !== 'confirmed') return sum
    return sum + (payment.entryType === 'charge' ? payment.amountCentavos : -payment.amountCentavos)
  }, 0)
}

export function outstanding(order: Order): number {
  return Math.max(0, order.totalCentavos - netPaid(order))
}

export function derivePaymentStatus(order: Order): PaymentStatus {
  const charges = order.payments
    .filter((payment) => payment.state === 'confirmed' && payment.entryType === 'charge')
    .reduce((sum, payment) => sum + payment.amountCentavos, 0)
  const refunds = order.payments
    .filter((payment) => payment.state === 'confirmed' && payment.entryType === 'refund')
    .reduce((sum, payment) => sum + payment.amountCentavos, 0)
  const net = charges - refunds
  const hasFailed = order.payments.some((payment) => payment.state === 'failed')
  const hasPending = order.payments.some((payment) => payment.state === 'pending')
  if (charges > 0 && refunds > 0 && net <= 0) return 'refunded'
  if (refunds > 0 && net > 0 && net < order.totalCentavos) return 'partially_refunded'
  if (order.totalCentavos > 0 && net >= order.totalCentavos) return 'paid'
  if (net > 0 && net < order.totalCentavos) return 'partially_paid'
  if (charges === 0 && hasFailed && !hasPending) return 'failed'
  return 'pending'
}

export function deriveFulfillmentStatus(order: Order): FulfillmentStatus {
  const ordered = order.items.reduce((sum, item) => sum + item.quantity, 0)
  const done = order.items.reduce((sum, item) => sum + item.fulfilledQty, 0)
  if (ordered > 0 && done >= ordered) return 'fulfilled'
  if (order.fulfillmentHold) return 'on_hold'
  if (done > 0) return 'partially_fulfilled'
  return 'unfulfilled'
}

export function recompute(order: Order): Order {
  const subtotal = order.items.reduce((sum, item) => sum + item.unitPriceCentavos * item.quantity, 0)
  const total = subtotal - order.discountCentavos + order.shippingCentavos
  const next = { ...order, subtotalCentavos: subtotal, totalCentavos: total }
  return {
    ...next,
    paymentStatus: derivePaymentStatus(next),
    fulfillmentStatus: deriveFulfillmentStatus(next),
  }
}

export function syncFulfilled(order: Order): Order {
  const items = order.items.map((item) => ({
    ...item,
    fulfilledQty: order.fulfillments.reduce(
      (sum, fulfillment) =>
        sum + (fulfillment.items.find((line) => line.orderItemId === item.id)?.quantity ?? 0),
      0,
    ),
  }))
  return recompute({ ...order, items })
}

export function variantLabel(parts: { color: string; storage: string; ram: string; model: string }): string {
  return [parts.color, parts.storage, parts.ram ? `${parts.ram} RAM` : '', parts.model].filter(Boolean).join(' · ')
}

const shipmentGraph: Record<ShipmentStatus, ShipmentStatus[]> = {
  preparing: ['packed', 'shipped'],
  packed: ['shipped'],
  shipped: ['in_transit', 'delivered', 'returned'],
  in_transit: ['delivered', 'returned'],
  delivered: ['returned'],
  returned: [],
}

export function canTransitionShipment(from: ShipmentStatus, to: ShipmentStatus, tracking: string): boolean {
  if (from === to) return true
  if (!shipmentGraph[from].includes(to)) return false
  if ((from === 'preparing' || from === 'packed') && to === 'shipped' && tracking.trim() === '') return false
  return true
}

export function customerName(state: DemoState, customerId: string): string {
  return state.customers.find((customer) => customer.id === customerId)?.name ?? 'Unknown customer'
}

export function orderBuyerName(state: DemoState, order: Order): string {
  const fromOrder = order.shipping.name.trim()
  if (fromOrder.length >= 2) return fromOrder
  return customerName(state, order.customerId)
}

export function orderBuyerEmail(order: Order, customer: Customer | undefined): string {
  const fromOrder = order.shipping.email.trim()
  if (fromOrder) return fromOrder
  return customer?.email.trim() ?? ''
}

export function orderBuyerPhone(order: Order, customer: Customer | undefined): string {
  const fromOrder = order.shipping.phone.trim()
  if (fromOrder) return fromOrder
  return customer?.phone.trim() ?? ''
}

function isPlausibleEmail(email: string): boolean {
  const trimmed = email.trim()
  return trimmed.length >= 5 && trimmed.includes('@') && trimmed.includes('.')
}

export function matchOrderTab(order: Order, tab: OrderTab): boolean {
  if (tab === 'all') return true
  if (tab === 'open') return order.orderStatus === 'open'
  if (tab === 'completed') return order.orderStatus === 'completed'
  if (tab === 'cancelled') return order.orderStatus === 'cancelled'
  if (tab === 'archived') return order.orderStatus === 'archived'
  if (tab === 'unfulfilled') {
    return (
      order.orderStatus === 'open' &&
      (order.fulfillmentStatus === 'unfulfilled' || order.fulfillmentStatus === 'partially_fulfilled')
    )
  }
  return (
    order.orderStatus === 'open' &&
    (order.paymentStatus === 'pending' ||
      order.paymentStatus === 'partially_paid' ||
      order.paymentStatus === 'failed')
  )
}

function fail(message: string): MutationResult {
  return { ok: false, message }
}

function ok(state: DemoState, message?: string): MutationResult {
  return { ok: true, state, message }
}

function replaceOrder(state: DemoState, order: Order): DemoState {
  return { ...state, orders: state.orders.map((item) => (item.id === order.id ? order : item)) }
}

function stamp(message: string, at: string) {
  return { id: `evt_${crypto.randomUUID()}`, at, actor: ACTOR, message }
}

function findOrder(state: DemoState, orderId: string): Order | undefined {
  return state.orders.find((order) => order.id === orderId)
}

export function markOrderPaid(state: DemoState, orderId: string, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  if (order.orderStatus === 'cancelled' || order.orderStatus === 'archived') {
    return fail('Cancelled and archived orders cannot be marked paid.')
  }
  const due = outstanding(order)
  if (due <= 0) return fail('This order is already paid.')
  const method = order.payments.find((payment) => payment.entryType === 'charge')?.method ?? 'cod'
  const pending = order.payments.find((payment) => payment.state === 'pending' && payment.entryType === 'charge' && payment.amountCentavos === due)
  const payments = pending
    ? order.payments.map((payment) =>
        payment.id === pending.id
          ? { ...payment, state: 'confirmed' as const, createdAt: at, note: 'Recorded by the store. Fulfillment was not changed.' }
          : payment,
      )
    : [
        ...order.payments,
        {
          id: `pay_${crypto.randomUUID()}`,
          entryType: 'charge' as const,
          method,
          amountCentavos: due,
          state: 'confirmed' as const,
          createdAt: at,
          note: 'Recorded by the store. Fulfillment was not changed.',
        },
      ]
  const next = recompute({
    ...order,
    payments,
    events: [...order.events, stamp('Payment confirmed for the outstanding balance. Fulfillment was left unchanged.', at)],
  })
  return ok(replaceOrder(state, next), `${order.number} marked paid. Fulfillment was not changed.`)
}

export function recordPartialPayment(state: DemoState, orderId: string, amount: number, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  if (order.orderStatus !== 'open') return fail('Partial payments can be recorded on open orders.')
  if (!Number.isInteger(amount) || amount <= 0) return fail('Enter a payment amount in centavos.')
  const due = outstanding(order)
  if (amount >= due) return fail('Use Mark as paid when the amount covers the balance.')
  const method = order.payments.find((payment) => payment.entryType === 'charge')?.method ?? 'bank_transfer'
  const next = recompute({
    ...order,
    payments: [
      ...order.payments,
      {
        id: `pay_${crypto.randomUUID()}`,
        entryType: 'charge',
        method,
        amountCentavos: amount,
        state: 'confirmed',
        createdAt: at,
        note: 'Partial payment recorded manually.',
      },
    ],
    events: [...order.events, stamp('Partial payment recorded. Fulfillment was left unchanged.', at)],
  })
  return ok(replaceOrder(state, next), 'Partial payment recorded.')
}

export function recordRefund(state: DemoState, orderId: string, amount: number, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  if (!Number.isInteger(amount) || amount <= 0) return fail('Enter a refund amount.')
  const net = netPaid(order)
  if (amount > net) return fail('Refund cannot exceed the confirmed net payment.')
  const next = recompute({
    ...order,
    payments: [
      ...order.payments,
      {
        id: `ref_${crypto.randomUUID()}`,
        entryType: 'refund',
        method: 'bank_transfer',
        amountCentavos: amount,
        state: 'confirmed',
        createdAt: at,
        note: 'Manual refund. No payment gateway is connected.',
      },
    ],
    events: [...order.events, stamp('Manual refund recorded. Fulfillment was left unchanged.', at)],
  })
  return ok(replaceOrder(state, next), 'Refund recorded.')
}

function applyDelta(
  state: DemoState,
  variantId: string,
  delta: number,
  movement: DemoState['movements'][number],
): MutationResult {
  if (state.movements.some((item) => item.idempotencyKey === movement.idempotencyKey)) return ok(state)
  let found = false
  const products = state.products.map((product) => ({
    ...product,
    variants: product.variants.map((variant) => {
      if (variant.id !== variantId) return variant
      found = true
      return variant
    }),
  }))
  if (!found) return fail('Variant was not found.')
  const variant = products.flatMap((product) => product.variants).find((item) => item.id === variantId)
  if (!variant) return fail('Variant was not found.')
  if (variant.trackInventory && variant.stockQty + delta < 0) {
    return fail(`${variant.sku} does not have enough stock for this change.`)
  }
  const updated = products.map((product) => ({
    ...product,
    variants: product.variants.map((item) =>
      item.id === variantId && item.trackInventory ? { ...item, stockQty: item.stockQty + delta } : item,
    ),
  }))
  return ok({ ...state, products: updated, movements: [...state.movements, movement] })
}

export function createFulfillment(
  state: DemoState,
  input: {
    orderId: string
    idempotencyKey: string
    lines: { orderItemId: string; quantity: number }[]
    courier: string
    trackingNumber: string
    trackingUrl: string
    shippedAt: string | null
    note: string
    at: string
  },
): MutationResult {
  if (state.orders.some((order) => order.fulfillments.some((item) => item.idempotencyKey === input.idempotencyKey))) {
    return ok(state, 'This fulfillment was already recorded.')
  }
  const order = findOrder(state, input.orderId)
  if (!order) return fail('Order was not found.')
  if (order.orderStatus !== 'open') return fail('Only open orders can be fulfilled.')
  if (order.fulfillmentHold) return fail('Release the hold before fulfilling items.')
  const lines = input.lines.filter((line) => line.quantity > 0)
  if (lines.length === 0) return fail('Select at least one item to fulfill.')
  for (const line of lines) {
    const item = order.items.find((entry) => entry.id === line.orderItemId)
    if (!item) return fail('One of the selected items is not on this order.')
    if (!Number.isInteger(line.quantity) || line.quantity > item.quantity - item.fulfilledQty) {
      return fail(`Fulfillment quantity for ${item.title} exceeds the remaining units.`)
    }
  }
  let nextState = state
  for (const line of lines) {
    const item = order.items.find((entry) => entry.id === line.orderItemId)!
    const applied = applyDelta(nextState, item.variantId, -line.quantity, {
      id: `mov_${input.idempotencyKey}_${line.orderItemId}`,
      variantId: item.variantId,
      delta: -line.quantity,
      reason: `Fulfilled on ${order.number}`,
      sourceType: 'fulfillment',
      sourceId: input.idempotencyKey,
      idempotencyKey: `fulfillment:${input.idempotencyKey}:${line.orderItemId}`,
      at: input.at,
    })
    if (!applied.ok) return applied
    nextState = applied.state
  }
  const tracking = input.trackingNumber.trim()
  const dispatched = tracking !== ''
  const fulfillment = {
    id: `ful_${crypto.randomUUID()}`,
    idempotencyKey: input.idempotencyKey,
    items: lines,
    note: input.note.trim(),
    createdAt: input.at,
    shipment: {
      id: `shp_${crypto.randomUUID()}`,
      status: dispatched ? ('shipped' as const) : ('preparing' as const),
      courier: input.courier.trim(),
      trackingNumber: tracking,
      trackingUrl: input.trackingUrl.trim(),
      shippedAt: dispatched ? input.shippedAt ?? input.at : null,
      deliveredAt: null,
    },
  }
  const fresh = nextState.orders.find((item) => item.id === order.id)!
  const next = syncFulfilled({
    ...fresh,
    fulfillments: [...fresh.fulfillments, fulfillment],
    events: [
      ...fresh.events,
      stamp(
        dispatched
          ? 'Items fulfilled and dispatched. Payment status was left unchanged.'
          : 'Items fulfilled and held for packing. Payment status was left unchanged.',
        input.at,
      ),
    ],
  })
  return ok(replaceOrder(nextState, next), 'Fulfillment recorded. Payment was not changed.')
}

export function updateShipment(
  state: DemoState,
  fulfillmentId: string,
  patch: { status?: ShipmentStatus; courier?: string; trackingNumber?: string; trackingUrl?: string },
  at: string,
): MutationResult {
  let message = 'Shipment updated.'
  let found = false
  const orders = state.orders.map((order) => {
    const fulfillment = order.fulfillments.find((item) => item.id === fulfillmentId)
    if (!fulfillment) return order
    found = true
    const tracking = patch.trackingNumber ?? fulfillment.shipment.trackingNumber
    const status = patch.status ?? fulfillment.shipment.status
    if (!canTransitionShipment(fulfillment.shipment.status, status, tracking)) {
      message = `Cannot move shipment from ${fulfillment.shipment.status.replaceAll('_', ' ')} to ${status.replaceAll('_', ' ')}.`
      return order
    }
    const shippedAt =
      status === 'shipped' || status === 'in_transit' || status === 'delivered' || status === 'returned'
        ? fulfillment.shipment.shippedAt ?? at
        : fulfillment.shipment.shippedAt
    return {
      ...order,
      fulfillments: order.fulfillments.map((item) =>
        item.id === fulfillmentId
          ? {
              ...item,
              shipment: {
                ...item.shipment,
                status,
                courier: patch.courier ?? item.shipment.courier,
                trackingNumber: tracking,
                trackingUrl: patch.trackingUrl ?? item.shipment.trackingUrl,
                shippedAt,
                deliveredAt: status === 'delivered' ? item.shipment.deliveredAt ?? at : item.shipment.deliveredAt,
              },
            }
          : item,
      ),
      events: [...order.events, stamp(`Shipment updated to ${status.replaceAll('_', ' ')}.`, at)],
    }
  })
  if (!found) return fail('Shipment was not found.')
  if (message.startsWith('Cannot')) return fail(message)
  return ok({ ...state, orders }, 'Shipment updated. Payment was not changed.')
}

export function setFulfillmentHold(state: DemoState, orderId: string, hold: boolean, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  if (order.orderStatus !== 'open') return fail('Only open orders can be held.')
  if (order.fulfillmentStatus === 'fulfilled') return fail('Fulfilled orders cannot be placed on hold.')
  const next = recompute({
    ...order,
    fulfillmentHold: hold,
    events: [...order.events, stamp(hold ? 'Fulfillment placed on hold.' : 'Fulfillment hold released.', at)],
  })
  return ok(replaceOrder(state, next), hold ? 'Order placed on hold.' : 'Hold released.')
}

export function canCancelOrder(order: Pick<Order, 'orderStatus'>): boolean {
  return order.orderStatus === 'open'
}

export function orderCancelBlockedMessage(order: Pick<Order, 'orderStatus'>): string | null {
  if (canCancelOrder(order)) return null
  if (order.orderStatus === 'archived') return 'This order is archived. Use Restore, then cancel while it is still open.'
  if (order.orderStatus === 'cancelled') return 'This order is already cancelled.'
  if (order.orderStatus === 'completed') return 'Completed orders cannot be cancelled. Record a refund if you need to return money.'
  return 'Only open orders can be cancelled.'
}

export function cancelOrder(state: DemoState, orderId: string, reason: string, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  const blocked = orderCancelBlockedMessage(order)
  if (blocked) return fail(blocked)
  if (reason.trim().length < 3) return fail('Enter a cancellation reason.')
  let nextState = state
  for (const item of order.items) {
    const remaining = item.quantity - item.fulfilledQty
    if (remaining <= 0) continue
    const applied = applyDelta(nextState, item.variantId, remaining, {
      id: `mov_cancel_${order.id}_${item.id}`,
      variantId: item.variantId,
      delta: remaining,
      reason: `Restock unfulfilled units from ${order.number}`,
      sourceType: 'cancellation',
      sourceId: order.id,
      idempotencyKey: `cancel:${order.id}:${item.id}`,
      at,
    })
    if (!applied.ok) return applied
    nextState = applied.state
  }
  const fresh = nextState.orders.find((item) => item.id === order.id)!
  const payments = fresh.payments.map((payment) =>
    payment.state === 'pending' ? { ...payment, state: 'failed' as const, note: 'Closed because the order was cancelled.' } : payment,
  )
  const next = recompute({
    ...fresh,
    orderStatus: 'cancelled',
    payments,
    events: [
      ...fresh.events,
      stamp(
        `Order cancelled. ${reason.trim()} Unfulfilled units were restocked once. Confirmed payments were not refunded automatically.`,
        at,
      ),
    ],
  })
  return ok(replaceOrder(nextState, next), `${order.number} cancelled.`)
}

function restockUnfulfilledForOrderRemoval(state: DemoState, order: Order, at: string, keyPrefix: string): MutationResult {
  let nextState = state
  for (const item of order.items) {
    const remaining = item.quantity - item.fulfilledQty
    if (remaining <= 0) continue
    const applied = applyDelta(nextState, item.variantId, remaining, {
      id: `mov_${keyPrefix}_${order.id}_${item.id}`,
      variantId: item.variantId,
      delta: remaining,
      reason: `Restock unfulfilled units after removing ${order.number}`,
      sourceType: 'cancellation',
      sourceId: order.id,
      idempotencyKey: `${keyPrefix}:${order.id}:${item.id}`,
      at,
    })
    if (!applied.ok) return applied
    nextState = applied.state
  }
  return ok(nextState)
}

/** Permanently removes an order from admin. Fulfilled units stay deducted; unfulfilled units are restocked. */
export function deleteOrder(state: DemoState, orderId: string, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  const restocked = restockUnfulfilledForOrderRemoval(state, order, at, 'delete')
  if (!restocked.ok) return restocked
  const orders = restocked.state.orders.filter((item) => item.id !== orderId)
  return ok({ ...restocked.state, orders }, `${order.number} deleted.`)
}

export function completeOrder(state: DemoState, orderId: string, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  if (order.orderStatus !== 'open') return fail('Only open orders can be completed.')
  if (order.paymentStatus !== 'paid' && order.paymentStatus !== 'partially_refunded') {
    return fail('Confirm payment before completing the order.')
  }
  if (order.fulfillmentStatus !== 'fulfilled') return fail('Fulfill every item before completing the order.')
  const next = {
    ...order,
    orderStatus: 'completed' as const,
    events: [...order.events, stamp('Order marked completed.', at)],
  }
  return ok(replaceOrder(state, next), `${order.number} completed.`)
}

export function archiveOrders(state: DemoState, orderIds: string[], at: string): MutationResult {
  const blocked: string[] = []
  let changed = 0
  const orders = state.orders.map((order) => {
    if (!orderIds.includes(order.id)) return order
    if (order.orderStatus === 'archived') {
      blocked.push(order.number)
      return order
    }
    changed += 1
    return {
      ...order,
      archivedFrom: order.orderStatus,
      orderStatus: 'archived' as const,
      events: [...order.events, stamp('Order archived. Stock and payment were not changed.', at)],
    }
  })
  if (changed === 0) return fail(blocked.length ? 'Those orders are already archived.' : 'Select an order to archive.')
  const suffix = blocked.length ? ` ${blocked.length} already archived.` : ''
  return ok({ ...state, orders }, `${changed} order${changed === 1 ? '' : 's'} archived.${suffix}`)
}

export function unarchiveOrder(state: DemoState, orderId: string, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  if (order.orderStatus !== 'archived' || !order.archivedFrom) return fail('This order is not archived.')
  const restored = order.archivedFrom
  const next: Order = {
    ...order,
    orderStatus: restored,
    archivedFrom: null,
    events: [...order.events, stamp(`Order restored to ${restored}.`, at)],
  }
  return ok(replaceOrder(state, next), `${order.number} restored.`)
}

export function addOrderNote(state: DemoState, orderId: string, body: string, at: string): MutationResult {
  const order = findOrder(state, orderId)
  if (!order) return fail('Order was not found.')
  if (body.trim().length < 2) return fail('Write a note before saving.')
  const next = {
    ...order,
    notes: [...order.notes, { id: `note_${crypto.randomUUID()}`, at, body: body.trim() }],
    events: [...order.events, stamp('Internal note added.', at)],
  }
  return ok(replaceOrder(state, next), 'Note saved.')
}

function productSlugFromInput(input: ProductInput): string {
  return slugify(input.title.trim())
}

function productImagesFromInput(input: ProductInput): string[] {
  if (input.images?.length) return input.images
  if (input.image?.trim()) return [input.image.trim()]
  return []
}

function validateProduct(state: DemoState, input: ProductInput, productId?: string): string | null {
  if (input.title.trim().length < 2) return 'Enter a product title.'
  const slug = productSlugFromInput(input)
  if (!slug) return 'Enter a product title that can be turned into a URL.'
  if (input.variants.length === 0) return 'Add at least one variant.'
  const slugTaken = state.products.some((product) => product.slug === slug && product.id !== productId)
  if (slugTaken) return 'That URL slug is already used.'
  const skus = input.variants.map((variant) => variant.sku.trim().toUpperCase())
  if (skus.some((sku) => sku === '')) return 'Every variant needs a SKU.'
  if (new Set(skus).size !== skus.length) return 'SKUs must be unique on this product.'
  const foreign = state.products
    .filter((product) => product.id !== productId)
    .flatMap((product) => product.variants.map((variant) => variant.sku.toUpperCase()))
  if (skus.some((sku) => foreign.includes(sku))) return 'A SKU is already used by another product.'
  for (const variant of input.variants) {
    if (!Number.isInteger(variant.priceCentavos) || variant.priceCentavos < 0) return 'Price must be zero or greater.'
    if (variant.compareAtCentavos !== null && variant.compareAtCentavos <= variant.priceCentavos) {
      return 'Compare-at price must be higher than the selling price, and only when a real reference exists.'
    }
    if (!Number.isInteger(variant.stockQty) || variant.stockQty < 0) return 'Stock cannot be negative.'
    if (!Number.isInteger(variant.wholesalePriceCentavos) || variant.wholesalePriceCentavos < 0) return 'Wholesale price must be zero or greater.'
    if (!Number.isInteger(variant.wholesaleMinQty) || variant.wholesaleMinQty < 1) return 'Wholesale minimum quantity must be at least 1.'
  }
  return null
}

function toVariant(input: ProductInput['variants'][number], previous?: Product['variants'][number]): Product['variants'][number] {
  return {
    id: input.id ?? previous?.id ?? `var_${crypto.randomUUID()}`,
    sku: input.sku.trim().toUpperCase(),
    color: input.color.trim(),
    storage: input.storage.trim(),
    ram: input.ram.trim(),
    model: input.model.trim(),
    priceCentavos: input.priceCentavos,
    compareAtCentavos: input.compareAtCentavos,
    costCentavos: input.costCentavos,
    stockQty: input.stockQty,
    lowStockThreshold: input.lowStockThreshold,
    trackInventory: input.trackInventory,
    available: input.available,
    wholesalePriceCentavos: input.wholesalePriceCentavos,
    wholesaleMinQty: input.wholesaleMinQty,
    tint: input.tint || previous?.tint || '#1c3d73',
  }
}

export function saveProduct(state: DemoState, input: ProductInput, productId: string | null, at: string): MutationResult {
  const problem = validateProduct(state, input, productId ?? undefined)
  if (problem) return fail(problem)
  const category = input.category.trim() || 'Accessories'
  const collectionIds = resolveProductCollectionIds(state, category, input.collectionIds)
  if (productId === null) {
    const product: Product = {
      id: `prd_${crypto.randomUUID()}`,
      title: input.title.trim(),
      description: input.description.trim(),
      brand: input.brand.trim() || 'Apple',
      category,
      tags: input.tags,
      specs: input.specs.filter((spec) => spec.label.trim() && spec.value.trim()),
      status: input.status,
      collectionIds,
      seoTitle: input.title.trim(),
      seoDescription: input.description.trim(),
      slug: productSlugFromInput(input),
      images: productImagesFromInput(input),
      image: productImagesFromInput(input)[0] ?? '',
      variants: input.variants.map((variant) => toVariant(variant)),
      createdAt: at,
    }
    let next = { ...state, products: [product, ...state.products] }
    for (const variant of product.variants) {
      if (!variant.trackInventory || variant.stockQty === 0) continue
      const applied = applyDelta(next, variant.id, 0, {
        id: `mov_open_${variant.id}`,
        variantId: variant.id,
        delta: 0,
        reason: 'Opening stock recorded with the product.',
        sourceType: 'adjustment',
        sourceId: product.id,
        idempotencyKey: `opening:${product.id}:${variant.id}`,
        at,
      })
      if (!applied.ok) return applied
      next = {
        ...applied.state,
        products: applied.state.products.map((item) =>
          item.id === product.id
            ? {
                ...item,
                variants: item.variants.map((entry) =>
                  entry.id === variant.id ? { ...entry, stockQty: variant.stockQty } : entry,
                ),
              }
            : item,
        ),
      }
    }
    const collections = next.collections.map((collection) => {
      const should = collectionIds.includes(collection.id)
      const has = collection.productIds.includes(product.id)
      if (should && !has) return { ...collection, productIds: uniqueIds([...collection.productIds, product.id]) }
      if (!should && has) return { ...collection, productIds: collection.productIds.filter((id) => id !== product.id) }
      return { ...collection, productIds: uniqueIds(collection.productIds) }
    })
    return ok({ ...next, collections }, 'Product created.')
  }
  const current = state.products.find((product) => product.id === productId)
  if (!current) return fail('Product was not found.')
  const variants = input.variants.map((variant) => toVariant(variant, current.variants.find((item) => item.id === variant.id)))
  const seededVariants = variants.map((variant) => {
    const previous = current.variants.find((item) => item.id === variant.id)
    return { ...variant, stockQty: previous?.stockQty ?? 0 }
  })
  let nextState: DemoState = {
    ...state,
    products: state.products.map((product) => (product.id === productId ? { ...product, variants: seededVariants } : product)),
  }
  for (const variant of variants) {
    const before = seededVariants.find((item) => item.id === variant.id)?.stockQty ?? 0
    const delta = variant.stockQty - before
    if (!variant.trackInventory || delta === 0) continue
    const key = `adjust:${productId}:${variant.id}:${at}:${delta}`
    const applied = applyDelta(nextState, variant.id, delta, {
      id: `mov_${key}`,
      variantId: variant.id,
      delta,
      reason: 'Stock edited on the product',
      sourceType: 'adjustment',
      sourceId: productId,
      idempotencyKey: key,
      at,
    })
    if (!applied.ok) return applied
    nextState = applied.state
  }
  const product: Product = {
    ...current,
    title: input.title.trim(),
    description: input.description.trim(),
    brand: input.brand.trim() || 'Apple',
    category,
    tags: input.tags,
    specs: input.specs.filter((spec) => spec.label.trim() && spec.value.trim()),
    status: input.status,
    collectionIds,
    seoTitle: input.title.trim(),
    seoDescription: input.description.trim(),
    slug: productSlugFromInput(input),
    images: productImagesFromInput(input),
    image: productImagesFromInput(input)[0] ?? '',
    variants,
  }
  const products = nextState.products.map((item) => (item.id === productId ? product : item))
  const collections = nextState.collections.map((collection) => {
    const has = collection.productIds.includes(product.id)
    const should = collectionIds.includes(collection.id)
    if (should && !has) return { ...collection, productIds: uniqueIds([...collection.productIds, product.id]) }
    if (!should && has) return { ...collection, productIds: collection.productIds.filter((id) => id !== product.id) }
    return { ...collection, productIds: uniqueIds(collection.productIds) }
  })
  return ok({ ...nextState, products, collections }, 'Product saved.')
}

export function productUsedOnOrder(state: DemoState, productId: string): boolean {
  return state.orders.some((order) => order.items.some((item) => item.productId === productId))
}

export function archiveProduct(state: DemoState, productId: string): MutationResult {
  const product = state.products.find((item) => item.id === productId)
  if (!product) return fail('Product was not found.')
  if (product.status === 'archived') return fail('This product is already archived.')
  const products = state.products.map((item) =>
    item.id === productId ? { ...item, status: 'archived' as const } : item,
  )
  return ok({ ...state, products }, 'Product archived. It is hidden from the live store but stays on past orders.')
}

export function deleteProduct(state: DemoState, productId: string): MutationResult {
  const product = state.products.find((item) => item.id === productId)
  if (!product) return fail('Product was not found.')
  if (productUsedOnOrder(state, productId)) {
    return fail('This product is on an order. Archive it instead of deleting.')
  }
  const products = state.products.filter((item) => item.id !== productId)
  const collections = state.collections.map((collection) => ({
    ...collection,
    productIds: uniqueIds(collection.productIds.filter((id) => id !== productId)),
  }))
  const movements = state.movements.filter((movement) => {
    const variantIds = new Set(product.variants.map((variant) => variant.id))
    return !variantIds.has(movement.variantId)
  })
  return ok({ ...state, products, collections, movements }, 'Product deleted.')
}

export function adjustInventory(
  state: DemoState,
  input: { variantId: string; delta: number; reason: string; idempotencyKey: string; at: string },
): MutationResult {
  if (!Number.isInteger(input.delta) || input.delta === 0) return fail('Enter a stock change other than zero.')
  if (input.reason.trim().length < 3) return fail('Enter a reason for the stock change.')
  const applied = applyDelta(state, input.variantId, input.delta, {
    id: `mov_${input.idempotencyKey}`,
    variantId: input.variantId,
    delta: input.delta,
    reason: input.reason.trim(),
    sourceType: 'adjustment',
    sourceId: input.variantId,
    idempotencyKey: input.idempotencyKey,
    at: input.at,
  })
  if (!applied.ok) return applied
  return ok(applied.state, 'Stock updated once.')
}

export function saveCollection(
  state: DemoState,
  input: {
    id: string | null
    title: string
    description: string
    slug: string
    published: boolean
    productIds: string[]
    seoTitle: string
    seoDescription: string
    tint: string
    image: string
  },
): MutationResult {
  if (input.title.trim().length < 2) return fail('Enter a collection name.')
  const slug = slugify(input.slug)
  if (!slug) return fail('Enter a URL slug.')
  if (state.collections.some((collection) => collection.slug === slug && collection.id !== input.id)) {
    return fail('That URL slug is already used.')
  }
  if (input.id === null) {
    const collection = {
      id: `col_${crypto.randomUUID()}`,
      title: input.title.trim(),
      description: input.description.trim(),
      slug,
      image: input.image.trim(),
      tint: input.tint,
      published: input.published,
      productIds: uniqueIds(input.productIds),
      seoTitle: input.seoTitle.trim() || input.title.trim(),
      seoDescription: input.seoDescription.trim(),
    }
    const assignedIds = uniqueIds(input.productIds)
    const products = state.products.map((product) =>
      assignedIds.includes(product.id)
        ? { ...product, collectionIds: Array.from(new Set([...product.collectionIds, collection.id])) }
        : product,
    )
    return ok({ ...state, collections: [collection, ...state.collections], products }, 'Collection created.')
  }
  const assignedIds = uniqueIds(input.productIds)
  const products = state.products.map((product) => {
    const assigned = assignedIds.includes(product.id)
    const ids = product.collectionIds.filter((id) => id !== input.id)
    return { ...product, collectionIds: assigned ? uniqueIds([...ids, input.id!]) : ids }
  })
  return ok(
    {
      ...state,
      products,
      collections: state.collections.map((collection) =>
        collection.id === input.id
          ? {
              ...collection,
              title: input.title.trim(),
              description: input.description.trim(),
              slug,
              published: input.published,
              productIds: assignedIds,
              seoTitle: input.seoTitle.trim() || input.title.trim(),
              seoDescription: input.seoDescription.trim(),
              image: input.image.trim(),
              tint: input.tint,
            }
          : collection,
      ),
    },
    'Collection saved.',
  )
}

const deviceForCategory: Record<string, DeviceKind> = {
  Smartphones: 'phone',
  Tablets: 'tablet',
  Laptops: 'laptop',
  Wearables: 'watch',
  Audio: 'audio',
  Accessories: 'accessory',
}

function nextOrderNumber(state: DemoState): string {
  const max = state.orders.reduce((highest, order) => {
    const value = Number(order.number.replace(/\D/g, ''))
    return Number.isFinite(value) ? Math.max(highest, value) : highest
  }, 10440)
  return `MG-${max + 1}`
}

export function findVariant(state: DemoState, variantId: string): { product: Product; variant: Variant } | undefined {
  for (const product of state.products) {
    const variant = product.variants.find((item) => item.id === variantId)
    if (variant) return { product, variant }
  }
  return undefined
}

export function priceFor(customer: Customer, variant: Variant): number {
  return customer.kind === 'wholesale' ? variant.wholesalePriceCentavos : variant.priceCentavos
}

export function explainLines(state: DemoState, customer: Customer, lines: DraftLine[]): string | null {
  if (lines.filter((line) => line.quantity > 0).length === 0) return 'Add at least one item.'
  for (const line of lines) {
    if (line.quantity === 0) continue
    const found = findVariant(state, line.variantId)
    if (!found) return 'One of the selected variants is not in the catalog.'
    if (!Number.isInteger(line.quantity) || line.quantity < 0) return 'Quantity must be a whole number.'
    if (customer.kind === 'wholesale' && line.quantity < found.variant.wholesaleMinQty) {
      return `${found.variant.sku} requires at least ${found.variant.wholesaleMinQty} units on a wholesale order.`
    }
  }
  return null
}

export function quoteDraft(state: DemoState, customerId: string, lines: DraftLine[]) {
  const customer = state.customers.find((item) => item.id === customerId)
  if (!customer) return null
  const problem = explainLines(state, customer, lines)
  const priced = lines
    .filter((line) => line.quantity > 0)
    .map((line) => {
      const found = findVariant(state, line.variantId)
      if (!found) return null
      const unit = priceFor(customer, found.variant)
      return {
        ...line,
        title: found.product.title,
        label: variantLabel(found.variant),
        sku: found.variant.sku,
        unit,
        lineTotal: unit * line.quantity,
        minQty: found.variant.wholesaleMinQty,
      }
    })
  if (priced.some((line) => line === null)) return null
  const ready = priced.filter((line): line is NonNullable<typeof line> => line !== null)
  const subtotal = ready.reduce((sum, line) => sum + line.lineTotal, 0)
  const shipping = subtotal === 0 || subtotal >= state.settings.freeDeliveryThresholdCentavos ? 0 : state.settings.standardDeliveryFeeCentavos
  return { customer, lines: ready, subtotal, shipping, total: subtotal + shipping, problem }
}

export function saveDraft(state: DemoState, draft: DraftOrder, at: string): MutationResult {
  const quote = quoteDraft(state, draft.customerId, draft.lines)
  if (!quote) return fail('Choose a customer and catalog variants.')
  if (quote.problem) return fail(quote.problem)
  const next: DraftOrder = {
    ...draft,
    channel: quote.customer.kind === 'wholesale' ? 'wholesale' : 'online_store',
    lines: quote.lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
    note: draft.note.trim(),
    updatedAt: at,
  }
  const exists = state.drafts.some((item) => item.id === draft.id)
  return ok(
    { ...state, drafts: exists ? state.drafts.map((item) => (item.id === draft.id ? next : item)) : [next, ...state.drafts] },
    exists ? 'Draft saved. Stock was not changed.' : 'Draft created. Stock was not changed.',
  )
}

export function convertDraft(state: DemoState, draftId: string, at: string): MutationResult {
  const draft = state.drafts.find((item) => item.id === draftId)
  if (!draft) return fail('Draft was not found.')
  const quote = quoteDraft(state, draft.customerId, draft.lines)
  if (!quote) return fail('The draft could not be priced.')
  if (quote.problem) return fail(quote.problem)
  const stockBefore = state.products.flatMap((product) => product.variants.map((variant) => variant.stockQty)).join(',')
  const order = syncFulfilled({
    id: `ord_${crypto.randomUUID()}`,
    number: nextOrderNumber(state),
    createdAt: at,
    channel: quote.customer.kind === 'wholesale' ? 'wholesale' : 'online_store',
    orderStatus: 'open',
    paymentStatus: 'pending',
    fulfillmentStatus: 'unfulfilled',
    fulfillmentHold: false,
    archivedFrom: null,
    customerId: quote.customer.id,
    items: quote.lines.map((line) => {
      const found = findVariant(state, line.variantId)!
      return {
        id: `li_${crypto.randomUUID()}`,
        variantId: found.variant.id,
        productId: found.product.id,
        title: found.product.title,
        variantLabel: variantLabel(found.variant),
        sku: found.variant.sku,
        tint: found.variant.tint,
        device: deviceForCategory[found.product.category] ?? 'phone',
        unitPriceCentavos: line.unit,
        quantity: line.quantity,
        fulfilledQty: 0,
      }
    }),
    discountCentavos: 0,
    shippingCentavos: quote.shipping,
    subtotalCentavos: 0,
    totalCentavos: 0,
    payments: [],
    fulfillments: [],
    events: [{ id: `evt_${crypto.randomUUID()}`, at, actor: ACTOR, message: 'Draft converted to an open order. Stock stays unchanged until fulfillment.' }],
    notes: draft.note ? [{ id: `note_${crypto.randomUUID()}`, at, body: draft.note }] : [],
    shipping: quote.customer.address,
    billing: quote.customer.address,
    deliveryMethod: 'standard_delivery',
  })
  const withPayment = syncFulfilled({
    ...order,
    payments: [
      {
        id: `pay_${crypto.randomUUID()}`,
        entryType: 'charge' as const,
        method: 'cod' as const,
        amountCentavos: order.totalCentavos,
        state: 'pending' as const,
        createdAt: at,
        note: 'Cash on delivery is not confirmed. Stock was not reduced.',
      },
    ],
  })
  const stockAfter = state.products.flatMap((product) => product.variants.map((variant) => variant.stockQty)).join(',')
  if (stockBefore !== stockAfter) return fail('Converting a draft must not change stock.')
  return ok(
    { ...state, drafts: state.drafts.filter((item) => item.id !== draftId), orders: [withPayment, ...state.orders] },
    `${withPayment.number} is open. Stock will fall only when the order is fulfilled.`,
  )
}

export function recordRecovery(state: DemoState, checkoutId: string, note: string, at: string): MutationResult {
  const checkout = state.abandoned.find((item) => item.id === checkoutId)
  if (!checkout) return fail('Checkout was not found.')
  if (note.trim().length < 3) return fail('Write the recovery message before recording it.')
  if (checkout.status === 'recovered') return fail('This checkout was already turned into a draft.')
  return ok(
    {
      ...state,
      abandoned: state.abandoned.map((item) =>
        item.id === checkoutId ? { ...item, status: 'contacted' as const, recoveryNote: note.trim(), updatedAt: at } : item,
      ),
    },
    'Recovery message recorded. No email or SMS was sent.',
  )
}

export function recoverAbandoned(state: DemoState, checkoutId: string, at: string): MutationResult {
  const checkout = state.abandoned.find((item) => item.id === checkoutId)
  if (!checkout) return fail('Checkout was not found.')
  if (!checkout.customerId) return fail('Link a customer before creating a draft.')
  if (checkout.status === 'recovered') return fail('A draft was already created from this checkout.')
  const draft: DraftOrder = {
    id: `drf_${crypto.randomUUID()}`,
    number: `DRAFT-${20 + state.drafts.length}`,
    customerId: checkout.customerId,
    channel: 'online_store',
    lines: checkout.lines,
    note: `Recovered from abandoned checkout ${checkout.id}. ${checkout.recoveryNote}`.trim(),
    updatedAt: at,
  }
  const saved = saveDraft(state, draft, at)
  if (!saved.ok) return saved
  return ok(
    {
      ...saved.state,
      abandoned: saved.state.abandoned.map((item) =>
        item.id === checkoutId ? { ...item, status: 'recovered' as const, updatedAt: at } : item,
      ),
    },
    'Abandoned checkout became a draft. Stock was not changed.',
  )
}

export function quoteRetail(state: DemoState, lines: DraftLine[], delivery: DeliveryMethod, zone: ShippingZone = 'mindanao') {
  return quoteStorefront(state, lines, delivery, zone, 'online_store')
}

export function quoteStorefront(state: DemoState, lines: DraftLine[], delivery: DeliveryMethod, zone: ShippingZone = 'mindanao', channel: 'online_store' | 'wholesale' = 'online_store') {
  const customer = state.customers.find((item) => item.kind === (channel === 'wholesale' ? 'wholesale' : 'retail'))
  if (!customer) return null
  const quote = quoteDraft(state, customer.id, lines)
  if (!quote) return null
  const shipping = delivery === 'store_pickup' || quote.subtotal === 0 || quote.subtotal >= state.settings.freeDeliveryThresholdCentavos ? 0 : courierFee(state.settings, delivery, zone)
  return { ...quote, shipping, total: quote.subtotal + shipping }
}

export function changeCart(state: DemoState, variantId: string, quantity: number, channel?: 'online_store' | 'wholesale'): MutationResult {
  const cart = state.cart ?? []
  if (!Number.isInteger(quantity) || quantity < 0) return fail('Quantity must be a whole number.')
  const nextChannel = channel ?? state.cartChannel ?? 'online_store'
  if (quantity === 0) {
    const cartNext = cart.filter((line) => line.variantId !== variantId)
    return ok({ ...state, cart: cartNext, cartChannel: cartNext.length === 0 ? 'online_store' : nextChannel }, 'Removed from the cart.')
  }
  const found = findVariant(state, variantId)
  if (!found || found.product.status !== 'active' || !found.variant.available) return fail('That item is not available.')
  if (nextChannel === 'wholesale' && quantity < found.variant.wholesaleMinQty) {
    return fail(`${found.product.title} requires at least ${found.variant.wholesaleMinQty}.`)
  }
  if (found.variant.trackInventory && quantity > found.variant.stockQty) {
    return fail(`${found.product.title} has ${found.variant.stockQty} on hand.`)
  }
  const next = cart.some((line) => line.variantId === variantId)
    ? cart.map((line) => (line.variantId === variantId ? { variantId, quantity } : line))
    : [...cart, { variantId, quantity }]
  return ok({ ...state, cart: next, cartChannel: nextChannel }, 'Cart updated. Stock was not reserved.')
}

export function placeCheckout(state: DemoState, request: CheckoutRequest, at: string): MutationResult {
  const key = request.idempotencyKey.trim()
  if (key.length < 8) return fail('Checkout could not be repeated safely.')
  const prior = (state.checkoutReceipts ?? []).find((receipt) => receipt.key === key)
  if (prior) {
    const existing = state.orders.find((order) => order.id === prior.orderId)
    return ok(state, existing ? `${existing.number} was already placed.` : 'This checkout was already placed.')
  }
  const channel = request.channel === 'wholesale' ? 'wholesale' : 'online_store'
  const customer = state.customers.find((item) => item.kind === (channel === 'wholesale' ? 'wholesale' : 'retail'))
  if (!customer) return fail('A customer record is required to place this order.')
  if (request.deliveryMethod === 'store_pickup' && !state.settings.pickupEnabled) return fail('Store pickup is not available.')
  if (request.shipping.name.trim().length < 2 || request.shipping.phone.trim().length < 7) return fail('Enter the name and phone for this order.')
  if (!isPlausibleEmail(request.shipping.email)) return fail('Enter a valid email for this order.')
  if (request.deliveryMethod !== 'store_pickup' && request.shipping.line1.trim().length < 3) return fail('Enter a delivery address.')
  if (request.deliveryMethod !== 'store_pickup' && request.shipping.city.trim().length < 2) return fail('Enter the delivery city.')
  if (request.deliveryMethod === 'store_pickup' && request.shipping.line1.trim().length < 3) return fail('Choose a pickup branch.')
  if (request.paymentMethod === 'cod' && !state.settings.codEnabled) return fail('Cash on delivery is turned off.')
  const zone = request.shippingZone ?? 'mindanao'
  const quote = quoteStorefront(state, request.lines, request.deliveryMethod, zone, channel)
  if (!quote) return fail('The cart could not be priced from the catalog.')
  if (quote.problem) return fail(quote.problem)
  for (const line of quote.lines) {
    const found = findVariant(state, line.variantId)
    if (!found) return fail('One of the selected variants is not in the catalog.')
    if (found.variant.trackInventory && line.quantity > found.variant.stockQty) {
      return fail(`${found.product.title} has ${found.variant.stockQty} on hand.`)
    }
  }
  const stockBefore = state.products.flatMap((product) => product.variants.map((variant) => variant.stockQty)).join(',')
  const order = syncFulfilled({
    id: `ord_${crypto.randomUUID()}`,
    number: nextOrderNumber(state),
    createdAt: at,
    channel,
    orderStatus: 'open',
    paymentStatus: 'pending',
    fulfillmentStatus: 'unfulfilled',
    fulfillmentHold: false,
    archivedFrom: null,
    customerId: customer.id,
    items: quote.lines.map((line) => {
      const found = findVariant(state, line.variantId)!
      return {
        id: `li_${crypto.randomUUID()}`,
        variantId: found.variant.id,
        productId: found.product.id,
        title: found.product.title,
        variantLabel: variantLabel(found.variant),
        sku: found.variant.sku,
        tint: found.variant.tint,
        device: deviceForCategory[found.product.category] ?? 'phone',
        unitPriceCentavos: line.unit,
        quantity: line.quantity,
        fulfilledQty: 0,
      }
    }),
    discountCentavos: 0,
    shippingCentavos: quote.shipping,
    subtotalCentavos: 0,
    totalCentavos: 0,
    payments: [],
    fulfillments: [],
    events: [{ id: `evt_${crypto.randomUUID()}`, at, actor: ACTOR, message: 'Placed from the storefront. Payment is still pending and stock stays unchanged until fulfillment.' }],
    notes: [],
    shipping: request.shipping,
    billing: request.shipping,
    deliveryMethod: request.deliveryMethod,
    shippingZone: request.deliveryMethod === 'store_pickup' ? undefined : zone,
  })
  const withPayment = syncFulfilled({
    ...order,
    payments: [
      {
        id: `pay_${crypto.randomUUID()}`,
        entryType: 'charge' as const,
        method: request.paymentMethod,
        amountCentavos: order.totalCentavos,
        state: 'pending' as const,
        createdAt: at,
        note: 'Recorded as a pending manual payment. Nothing was charged.',
        ...(request.paymentProof?.startsWith('data:image/') ? { proof: request.paymentProof } : {}),
      },
    ],
  })
  const stockAfter = state.products.flatMap((product) => product.variants.map((variant) => variant.stockQty)).join(',')
  if (stockBefore !== stockAfter) return fail('Placing an order must not change stock.')
  return ok(
    {
      ...state,
      orders: [withPayment, ...state.orders],
      cart: [],
      cartChannel: 'online_store',
      checkoutReceipts: [{ key, orderId: withPayment.id }, ...(state.checkoutReceipts ?? [])],
    },
    `${withPayment.number} is open. No payment was collected and stock was not reduced.`,
  )
}

export function publishSections(state: DemoState): MutationResult {
  return ok(
    { ...state, sectionPublished: structuredClone(state.sectionDraft) },
    'Sections published.',
  )
}

export function discardSectionDraft(state: DemoState): MutationResult {
  return ok({ ...state, sectionDraft: structuredClone(state.sectionPublished) }, 'Draft discarded.')
}
