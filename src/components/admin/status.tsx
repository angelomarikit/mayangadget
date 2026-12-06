import type { FulfillmentStatus, OrderStatus, PaymentStatus, ProductStatus, ShipmentStatus } from '../../domain/types'
import { Badge } from './ui'

const paymentTone: Record<PaymentStatus, 'blue' | 'green' | 'amber' | 'red' | 'slate'> = {
  pending: 'amber',
  partially_paid: 'blue',
  paid: 'green',
  partially_refunded: 'slate',
  refunded: 'slate',
  failed: 'red',
}

export const paymentLabel: Record<PaymentStatus, string> = {
  pending: 'Pending',
  partially_paid: 'Partially paid',
  paid: 'Paid',
  partially_refunded: 'Partially refunded',
  refunded: 'Refunded',
  failed: 'Failed',
}

export const fulfillmentLabel: Record<FulfillmentStatus, string> = {
  unfulfilled: 'Unfulfilled',
  partially_fulfilled: 'Partially fulfilled',
  fulfilled: 'Fulfilled',
  on_hold: 'On hold',
}

export const orderLabel: Record<OrderStatus, string> = {
  open: 'Open',
  completed: 'Completed',
  cancelled: 'Cancelled',
  archived: 'Archived',
}

export const shipmentLabel: Record<ShipmentStatus, string> = {
  preparing: 'Preparing',
  packed: 'Packed',
  shipped: 'Shipped',
  in_transit: 'In transit',
  delivered: 'Delivered',
  returned: 'Returned',
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={paymentTone[status]}>{paymentLabel[status]}</Badge>
}

export function FulfillmentBadge({ status }: { status: FulfillmentStatus }) {
  const tone = status === 'fulfilled' ? 'green' : status === 'on_hold' ? 'slate' : status === 'partially_fulfilled' ? 'blue' : 'amber'
  return <Badge tone={tone}>{fulfillmentLabel[status]}</Badge>
}

export function OrderBadge({ status }: { status: OrderStatus }) {
  const tone = status === 'completed' ? 'green' : status === 'cancelled' ? 'red' : status === 'archived' ? 'slate' : 'blue'
  return <Badge tone={tone}>{orderLabel[status]}</Badge>
}

export function ProductBadge({ status }: { status: ProductStatus }) {
  const tone = status === 'active' ? 'green' : status === 'archived' ? 'slate' : 'amber'
  return <Badge tone={tone}>{status === 'active' ? 'Active' : status === 'archived' ? 'Archived' : 'Draft'}</Badge>
}

export function ShipmentBadge({ status }: { status: ShipmentStatus }) {
  return <Badge tone={status === 'delivered' ? 'green' : status === 'returned' ? 'red' : 'blue'}>{shipmentLabel[status]}</Badge>
}

export function deliveryLabel(method: 'standard_delivery' | 'store_pickup' | 'jnt' | 'lbc') {
  if (method === 'store_pickup') return 'Store pickup'
  if (method === 'jnt') return 'J&T Express'
  if (method === 'lbc') return 'LBC'
  return 'Standard delivery'
}
