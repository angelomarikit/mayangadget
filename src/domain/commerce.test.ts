import { describe, expect, it } from 'vitest'
import {
  canTransitionShipment,
  cancelOrder,
  completeOrder,
  convertDraft,
  createFulfillment,
  deriveFulfillmentStatus,
  derivePaymentStatus,
  markOrderPaid,
  netPaid,
  outstanding,
  recoverAbandoned,
  placeCheckout,
  quoteRetail,
  quoteStorefront,
  recordRecovery,
  saveDraft,
} from './commerce'
import { confirmedSales, salesWindow } from './metrics'
import { suggestZone } from './shipping'
import { createSeed } from '../demo/seed'

const at = '2026-12-06T04:00:00.000Z'

function order(number: string) {
  const found = createSeed().orders.find((item) => item.number === number)
  if (!found) throw new Error(number)
  return found
}

describe('seed statuses', () => {
  it('keeps payment, fulfillment, and order status independent', () => {
    expect(order('MG-10421')).toMatchObject({ orderStatus: 'open', paymentStatus: 'pending', fulfillmentStatus: 'unfulfilled' })
    expect(order('MG-10418')).toMatchObject({ paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled' })
    expect(order('MG-10402')).toMatchObject({ paymentStatus: 'paid', fulfillmentStatus: 'partially_fulfilled' })
    expect(order('MG-10388')).toMatchObject({ orderStatus: 'completed', paymentStatus: 'paid', fulfillmentStatus: 'fulfilled' })
    expect(order('MG-10370')).toMatchObject({ orderStatus: 'cancelled', paymentStatus: 'failed' })
    expect(order('MG-10355')).toMatchObject({ paymentStatus: 'partially_paid', fulfillmentStatus: 'unfulfilled' })
    expect(order('MG-10430')).toMatchObject({ paymentStatus: 'paid', fulfillmentStatus: 'on_hold' })
    expect(order('MG-10340')).toMatchObject({ paymentStatus: 'partially_refunded', fulfillmentStatus: 'fulfilled' })
    expect(order('MG-10290').orderStatus).toBe('archived')
  })
})

describe('payments and fulfillment', () => {
  it('does not fulfill an order when payment is confirmed', () => {
    const seed = createSeed()
    const result = markOrderPaid(seed, 'ord_10421', at)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const next = result.state.orders.find((item) => item.id === 'ord_10421')!
    expect(next.paymentStatus).toBe('paid')
    expect(next.fulfillmentStatus).toBe('unfulfilled')
    expect(next.orderStatus).toBe('open')
  })

  it('does not mark cash on delivery paid when items are fulfilled', () => {
    const seed = createSeed()
    const before = seed.products.flatMap((product) => product.variants).find((item) => item.id === 'var_16pro_256')!.stockQty
    const result = createFulfillment(seed, {
      orderId: 'ord_10421',
      idempotencyKey: 'ful-test-1',
      lines: [{ orderItemId: 'li_10421_1', quantity: 1 }],
      courier: 'Store rider (manual)',
      trackingNumber: 'DEMO-NEW',
      trackingUrl: '',
      shippedAt: at,
      note: '',
      at,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const next = result.state.orders.find((item) => item.id === 'ord_10421')!
    expect(next.paymentStatus).toBe('pending')
    expect(next.fulfillmentStatus).toBe('fulfilled')
    expect(netPaid(next)).toBe(0)
    const stock = result.state.products.flatMap((product) => product.variants).find((item) => item.id === 'var_16pro_256')!.stockQty
    expect(stock).toBe(before - 1)
  })

  it('rejects a quantity above the remainder and ignores a repeated fulfillment key', () => {
    const seed = createSeed()
    const over = createFulfillment(seed, {
      orderId: 'ord_10418',
      idempotencyKey: 'ful-over',
      lines: [{ orderItemId: 'li_10418_1', quantity: 2 }],
      courier: '',
      trackingNumber: '',
      trackingUrl: '',
      shippedAt: null,
      note: '',
      at,
    })
    expect(over.ok).toBe(false)
    const once = createFulfillment(seed, {
      orderId: 'ord_10418',
      idempotencyKey: 'ful-once',
      lines: [{ orderItemId: 'li_10418_2', quantity: 1 }],
      courier: '',
      trackingNumber: '',
      trackingUrl: '',
      shippedAt: null,
      note: '',
      at,
    })
    expect(once.ok).toBe(true)
    if (!once.ok) return
    const stockOnce = once.state.products.flatMap((product) => product.variants).find((item) => item.id === 'var_pencil')!.stockQty
    const twice = createFulfillment(once.state, {
      orderId: 'ord_10418',
      idempotencyKey: 'ful-once',
      lines: [{ orderItemId: 'li_10418_2', quantity: 1 }],
      courier: '',
      trackingNumber: '',
      trackingUrl: '',
      shippedAt: null,
      note: '',
      at,
    })
    expect(twice.ok).toBe(true)
    if (!twice.ok) return
    const stockTwice = twice.state.products.flatMap((product) => product.variants).find((item) => item.id === 'var_pencil')!.stockQty
    expect(stockTwice).toBe(stockOnce)
    const movements = twice.state.movements.filter((item) => item.idempotencyKey.includes('ful-once'))
    expect(movements).toHaveLength(1)
  })

  it('restocks unfulfilled units once on cancel and does not refund confirmed cash', () => {
    const seed = createSeed()
    const before = seed.products.flatMap((product) => product.variants).find((item) => item.id === 'var_air_128')!.stockQty
    const result = cancelOrder(seed, 'ord_10418', 'Customer changed their mind', at)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const next = result.state.orders.find((item) => item.id === 'ord_10418')!
    expect(next.orderStatus).toBe('cancelled')
    expect(next.paymentStatus).toBe('paid')
    const stock = result.state.products.flatMap((product) => product.variants).find((item) => item.id === 'var_air_128')!.stockQty
    expect(stock).toBe(before + 1)
    const again = cancelOrder(result.state, 'ord_10418', 'Customer changed their mind', at)
    expect(again.ok).toBe(false)
  })

  it('blocks completion until payment and fulfillment are both done', () => {
    const seed = createSeed()
    expect(completeOrder(seed, 'ord_10421', at).ok).toBe(false)
    const paid = markOrderPaid(seed, 'ord_10421', at)
    expect(paid.ok).toBe(true)
    if (!paid.ok) return
    expect(completeOrder(paid.state, 'ord_10421', at).ok).toBe(false)
  })
})

describe('shipments and sales', () => {
  it('blocks an invalid shipment jump', () => {
    expect(canTransitionShipment('preparing', 'delivered', 'TRACK')).toBe(false)
    expect(canTransitionShipment('preparing', 'shipped', '')).toBe(false)
    expect(canTransitionShipment('preparing', 'shipped', 'TRACK')).toBe(true)
  })

  it('excludes pending cash on delivery from confirmed sales', () => {
    const seed = createSeed()
    const window = salesWindow()
    const sales = confirmedSales(seed.orders, window.currentStart, window.currentEnd)
    const pending = order('MG-10421')
    expect(outstanding(pending)).toBe(pending.totalCentavos)
    expect(derivePaymentStatus(pending)).toBe('pending')
    expect(deriveFulfillmentStatus(pending)).toBe('unfulfilled')
    expect(netPaid(pending)).toBe(0)
    const withoutPending = confirmedSales(
      seed.orders.filter((item) => item.id !== pending.id),
      window.currentStart,
      window.currentEnd,
    )
    expect(sales).toBe(withoutPending)
  })
})

function stockOf(state: ReturnType<typeof createSeed>, variantId: string) {
  return state.products.flatMap((product) => product.variants).find((item) => item.id === variantId)!.stockQty
}

describe('wholesale, drafts, and recovery', () => {
  it('rejects a wholesale line below the minimum quantity', () => {
    const seed = createSeed()
    const result = saveDraft(seed, {
      id: 'drf_low',
      number: 'DRAFT-99',
      customerId: 'cus_c',
      channel: 'wholesale',
      lines: [{ variantId: 'var_16pro_256', quantity: 1 }],
      note: '',
      updatedAt: at,
    }, at)
    expect(result.ok).toBe(false)
  })

  it('converts a wholesale draft without changing stock, then fulfillment reduces it', () => {
    const seed = createSeed()
    const before = stockOf(seed, 'var_16pro_256')
    const opened = convertDraft(seed, 'drf_12', at)
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    expect(stockOf(opened.state, 'var_16pro_256')).toBe(before)
    const order = opened.state.orders[0]
    expect(order.channel).toBe('wholesale')
    expect(order.paymentStatus).toBe('pending')
    expect(order.fulfillmentStatus).toBe('unfulfilled')
    expect(order.items[0].quantity).toBe(2)
    const fulfilled = createFulfillment(opened.state, {
      orderId: order.id,
      idempotencyKey: 'ful-wholesale',
      lines: [{ orderItemId: order.items[0].id, quantity: 2 }],
      courier: '',
      trackingNumber: '',
      trackingUrl: '',
      shippedAt: null,
      note: '',
      at,
    })
    expect(fulfilled.ok).toBe(true)
    if (!fulfilled.ok) return
    expect(stockOf(fulfilled.state, 'var_16pro_256')).toBe(before - 2)
  })

  it('records a recovery note and creates a draft without an order or a stock change', () => {
    const seed = createSeed()
    const before = stockOf(seed, 'var_mba_16')
    const noted = recordRecovery(seed, 'abd_7', 'Call about the MacBook Air draft.', at)
    expect(noted.ok).toBe(true)
    if (!noted.ok) return
    expect(noted.state.orders).toHaveLength(seed.orders.length)
    const recovered = recoverAbandoned(noted.state, 'abd_7', at)
    expect(recovered.ok).toBe(true)
    if (!recovered.ok) return
    expect(recovered.state.orders).toHaveLength(seed.orders.length)
    expect(recovered.state.abandoned.find((item) => item.id === 'abd_7')?.status).toBe('recovered')
    expect(recovered.state.drafts.some((item) => item.lines.some((line) => line.variantId === 'var_mba_16'))).toBe(true)
    expect(stockOf(recovered.state, 'var_mba_16')).toBe(before)
  })

  it('places a storefront order from catalog prices without charging or reducing stock', () => {
    const seed = createSeed()
    const variantId = 'var_iphone_18_pro_max'
    const before = stockOf(seed, variantId)
    const retail = seed.products.flatMap((product) => product.variants).find((variant) => variant.id === variantId)
    const placed = placeCheckout(seed, {
      lines: [{ variantId, quantity: 1 }],
      deliveryMethod: 'store_pickup',
      paymentMethod: 'cod',
      shipping: { name: 'Buyer Example', email: 'buyer@example.com', phone: '09170000000', line1: 'Pickup at MG Tech Hub', city: 'Davao City', region: '', postal: '' },
      idempotencyKey: 'checkout-key-1',
    }, at)
    expect(placed.ok).toBe(true)
    if (!placed.ok || !retail) return
    const order = placed.state.orders[0]
    expect(order.channel).toBe('online_store')
    expect(order.paymentStatus).toBe('pending')
    expect(order.fulfillmentStatus).toBe('unfulfilled')
    expect(order.items[0].unitPriceCentavos).toBe(retail.priceCentavos)
    expect(order.shippingCentavos).toBe(0)
    expect(order.payments[0].state).toBe('pending')
    expect(stockOf(placed.state, variantId)).toBe(before)
    expect(placed.state.cart).toHaveLength(0)
    const again = placeCheckout(placed.state, {
      lines: [{ variantId, quantity: 1 }],
      deliveryMethod: 'store_pickup',
      paymentMethod: 'cod',
      shipping: order.shipping,
      idempotencyKey: 'checkout-key-1',
    }, at)
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.state.orders).toHaveLength(placed.state.orders.length)
  })

  it('prices J&T and LBC from Davao by destination and keeps pickup free', () => {
    const seed = createSeed()
    const lines = [{ variantId: 'var_watch_42', quantity: 1 }]
    expect(quoteRetail(seed, lines, 'jnt', 'mindanao')?.shipping).toBe(15500)
    expect(quoteRetail(seed, lines, 'jnt', 'manila')?.shipping).toBe(19500)
    expect(quoteRetail(seed, lines, 'lbc', 'visayas')?.shipping).toBe(33500)
    expect(quoteRetail(seed, lines, 'store_pickup', 'manila')?.shipping).toBe(0)
    expect(suggestZone('Digos', 'Davao del Sur')).toBe('mindanao')
    expect(suggestZone('Quezon City', '')).toBe('manila')
  })

  it('prices a wholesale cart at the dealer price and keeps the minimum quantity', () => {
    const seed = createSeed()
    const variant = seed.products.flatMap((product) => product.variants).find((item) => item.id === 'var_watch_42')
    if (!variant) return
    const lines = [{ variantId: variant.id, quantity: variant.wholesaleMinQty }]
    const quote = quoteStorefront(seed, lines, 'store_pickup', 'mindanao', 'wholesale')
    expect(quote?.lines[0].unit).toBe(variant.wholesalePriceCentavos)
    expect(quote?.shipping).toBe(0)
    expect(quoteStorefront(seed, [{ variantId: variant.id, quantity: 1 }], 'store_pickup', 'mindanao', 'wholesale')?.problem).toBeTruthy()
    const before = stockOf(seed, variant.id)
    const placed = placeCheckout(seed, {
      lines,
      deliveryMethod: 'store_pickup',
      paymentMethod: 'cod',
      shipping: { name: 'Dealer Example', email: 'dealer@example.com', phone: '09170000000', line1: 'Pickup at MG Tech Hub', city: 'Davao City', region: '', postal: '' },
      idempotencyKey: 'wholesale-cart-1',
      channel: 'wholesale',
    }, at)
    expect(placed.ok).toBe(true)
    if (!placed.ok) return
    expect(placed.state.orders[0].channel).toBe('wholesale')
    expect(placed.state.orders[0].items[0].unitPriceCentavos).toBe(variant.wholesalePriceCentavos)
    expect(stockOf(placed.state, variant.id)).toBe(before)
  })
})
