import { netPaid } from './commerce'
import type { DemoState, Order } from './types'
import { DEMO_AS_OF } from './types'

function manilaDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function shiftDay(ymd: string, days: number): string {
  const time = new Date(`${ymd}T12:00:00+08:00`).getTime() + days * 86_400_000
  return manilaDay(new Date(time))
}

function range(startYmd: string, endYmdExclusive: string, order: Order): boolean {
  const time = new Date(order.createdAt).getTime()
  return time >= new Date(`${startYmd}T00:00:00+08:00`).getTime() && time < new Date(`${endYmdExclusive}T00:00:00+08:00`).getTime()
}

export function salesWindow(asOf = DEMO_AS_OF) {
  const today = manilaDay(new Date(asOf))
  const currentStart = shiftDay(today, -6)
  const currentEnd = shiftDay(today, 1)
  const previousStart = shiftDay(currentStart, -7)
  return { currentStart, currentEnd, previousStart, previousEnd: currentStart }
}

export function confirmedSales(orders: Order[], start: string, end: string): number {
  return orders.reduce((sum, order) => {
    if (order.orderStatus === 'cancelled') return sum
    if (!range(start, end, order)) return sum
    return sum + netPaid(order)
  }, 0)
}

export function placedOrders(orders: Order[], start: string, end: string): number {
  return orders.filter((order) => order.orderStatus !== 'cancelled' && range(start, end, order)).length
}

export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

export function bestSellers(state: DemoState) {
  const totals = new Map<string, { productId: string; title: string; quantity: number; tint: string }>()
  for (const order of state.orders) {
    if (order.orderStatus === 'cancelled') continue
    for (const item of order.items) {
      const current = totals.get(item.productId) ?? {
        productId: item.productId,
        title: item.title,
        quantity: 0,
        tint: item.tint,
      }
      current.quantity += item.quantity
      totals.set(item.productId, current)
    }
  }
  return Array.from(totals.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5)
}

export function channelSales(orders: Order[]) {
  return orders.reduce(
    (totals, order) => {
      if (order.orderStatus === 'cancelled') return totals
      totals[order.channel] += netPaid(order)
      return totals
    },
    { online_store: 0, wholesale: 0 },
  )
}

export function paymentMix(orders: Order[]) {
  const mix = new Map<string, number>()
  for (const order of orders) {
    if (order.orderStatus === 'cancelled') continue
    for (const payment of order.payments) {
      if (payment.entryType !== 'charge' || payment.state !== 'confirmed') continue
      mix.set(payment.method, (mix.get(payment.method) ?? 0) + payment.amountCentavos)
    }
  }
  return Array.from(mix.entries()).map(([method, amountCentavos]) => ({ method, amountCentavos }))
}

export function fulfillmentAging(orders: Order[], asOf = DEMO_AS_OF) {
  const now = new Date(asOf).getTime()
  return orders
    .filter((order) => order.orderStatus === 'open' && order.fulfillmentStatus !== 'fulfilled')
    .map((order) => ({
      number: order.number,
      channel: order.channel,
      fulfillmentStatus: order.fulfillmentStatus,
      days: Math.max(0, Math.floor((now - new Date(order.createdAt).getTime()) / 86_400_000)),
    }))
    .sort((a, b) => b.days - a.days)
}

export function lowStock(state: DemoState) {
  return state.products.flatMap((product) =>
    product.variants
      .filter((variant) => variant.trackInventory && variant.stockQty <= variant.lowStockThreshold)
      .map((variant) => ({ product, variant })),
  )
}

export function attentionOrders(state: DemoState) {
  return state.orders.filter((order) => {
    if (order.orderStatus !== 'open') return false
    const unpaid = order.paymentStatus === 'pending' || order.paymentStatus === 'partially_paid' || order.paymentStatus === 'failed'
    const waiting =
      order.fulfillmentStatus === 'unfulfilled' ||
      order.fulfillmentStatus === 'partially_fulfilled' ||
      order.fulfillmentStatus === 'on_hold'
    return unpaid || waiting
  })
}
