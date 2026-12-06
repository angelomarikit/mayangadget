import type { ShippingZone } from './shipping'

export type OrderStatus = 'open' | 'completed' | 'cancelled' | 'archived'
export type PaymentStatus =
  | 'pending'
  | 'partially_paid'
  | 'paid'
  | 'partially_refunded'
  | 'refunded'
  | 'failed'
export type FulfillmentStatus = 'unfulfilled' | 'partially_fulfilled' | 'fulfilled' | 'on_hold'
export type ShipmentStatus = 'preparing' | 'packed' | 'shipped' | 'in_transit' | 'delivered' | 'returned'
export type ProductStatus = 'draft' | 'active' | 'archived'
export type PaymentMethod = 'cod' | 'bank_transfer' | 'e_wallet' | 'card_manual'
export type DeliveryMethod = 'standard_delivery' | 'store_pickup' | 'jnt' | 'lbc'
export type PublishStatus = 'draft' | 'published'
export type FeedbackStatus = 'pending' | 'published' | 'rejected'
export type SectionKey =
  | 'announcement'
  | 'header'
  | 'hero'
  | 'categories'
  | 'salePromotions'
  | 'featuredCollections'
  | 'featuredProducts'
  | 'promo'
  | 'latestArrivals'
  | 'feedback'
  | 'blog'
  | 'footer'

export interface Variant {
  id: string
  sku: string
  color: string
  storage: string
  ram: string
  model: string
  priceCentavos: number
  compareAtCentavos: number | null
  costCentavos: number | null
  wholesalePriceCentavos: number
  wholesaleMinQty: number
  stockQty: number
  lowStockThreshold: number
  trackInventory: boolean
  available: boolean
  tint: string
}

export interface Product {
  id: string
  title: string
  description: string
  brand: string
  category: string
  tags: string[]
  specs: { label: string; value: string }[]
  status: ProductStatus
  collectionIds: string[]
  seoTitle: string
  seoDescription: string
  slug: string
  image: string
  images: string[]
  variants: Variant[]
  createdAt: string
}

export interface Collection {
  id: string
  title: string
  description: string
  slug: string
  image: string
  tint: string
  published: boolean
  productIds: string[]
  seoTitle: string
  seoDescription: string
}

export interface Address {
  name: string
  email: string
  phone: string
  line1: string
  city: string
  region: string
  postal: string
}

export interface OrderItem {
  id: string
  variantId: string
  productId: string
  title: string
  variantLabel: string
  sku: string
  tint: string
  device: DeviceKind
  unitPriceCentavos: number
  quantity: number
  fulfilledQty: number
}

export type DeviceKind = 'phone' | 'tablet' | 'laptop' | 'watch' | 'audio' | 'accessory'

export interface PaymentRecord {
  id: string
  entryType: 'charge' | 'refund'
  method: PaymentMethod
  amountCentavos: number
  state: 'pending' | 'confirmed' | 'failed'
  createdAt: string
  note: string
  proof?: string
}

export interface Shipment {
  id: string
  status: ShipmentStatus
  courier: string
  trackingNumber: string
  trackingUrl: string
  shippedAt: string | null
  deliveredAt: string | null
}

export interface Fulfillment {
  id: string
  idempotencyKey: string
  items: { orderItemId: string; quantity: number }[]
  shipment: Shipment
  note: string
  createdAt: string
}

export interface OrderEvent {
  id: string
  at: string
  actor: string
  message: string
}

export interface Order {
  id: string
  number: string
  createdAt: string
  channel: 'online_store' | 'wholesale'
  orderStatus: OrderStatus
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  fulfillmentHold: boolean
  archivedFrom: OrderStatus | null
  customerId: string
  items: OrderItem[]
  discountCentavos: number
  shippingCentavos: number
  subtotalCentavos: number
  totalCentavos: number
  payments: PaymentRecord[]
  fulfillments: Fulfillment[]
  events: OrderEvent[]
  notes: { id: string; at: string; body: string }[]
  shipping: Address
  billing: Address
  deliveryMethod: DeliveryMethod
  shippingZone?: ShippingZone
}

export type CustomerKind = 'retail' | 'wholesale'

export interface Customer {
  id: string
  name: string
  email: string
  phone: string
  kind: CustomerKind
  registeredAt: string
  notes: { id: string; at: string; body: string }[]
  address: Address
}

export interface DraftLine {
  variantId: string
  quantity: number
}

export interface CheckoutReceipt {
  key: string
  orderId: string
}

export interface CheckoutRequest {
  lines: DraftLine[]
  deliveryMethod: DeliveryMethod
  paymentMethod: PaymentMethod
  shipping: Address
  idempotencyKey: string
  shippingZone?: ShippingZone
  paymentProof?: string
  channel?: 'online_store' | 'wholesale'
}

export interface DraftOrder {
  id: string
  number: string
  customerId: string
  channel: 'online_store' | 'wholesale'
  lines: DraftLine[]
  note: string
  updatedAt: string
}

export type RecoveryStatus = 'open' | 'contacted' | 'recovered'

export interface AbandonedCheckout {
  id: string
  customerId: string | null
  customerLabel: string
  email: string
  lines: DraftLine[]
  summary: string
  totalCentavos: number
  updatedAt: string
  status: RecoveryStatus
  recoveryNote: string
}

export interface PageDocument {
  id: string
  title: string
  slug: string
  body: string
  status: PublishStatus
  seoTitle: string
  seoDescription: string
  policy: boolean
}

export interface BlogPost {
  id: string
  title: string
  slug: string
  excerpt: string
  body: string
  status: PublishStatus
  updatedAt: string
}

export interface FeedbackItem {
  id: string
  customerId: string
  rating: number
  body: string
  status: FeedbackStatus
  createdAt: string
}

export interface HeroSlide {
  eyebrow: string
  title: string
  subtitle: string
  buttonLabel: string
  buttonHref: string
  image: string
  tint: string
}

export interface PromotionCard {
  id: string
  title: string
  image: string
  href: string
  visible: boolean
}

export interface SectionBlock {
  id: string
  key: SectionKey
  visible: boolean
  title: string
  subtitle: string
  buttonLabel: string
  buttonHref: string
  tint: string
  productIds: string[]
  collectionIds: string[]
  slides: HeroSlide[]
  promotions?: PromotionCard[]
  /** Happy-customers carousel (feedback section). */
  photos?: string[]
}

export interface NavItem {
  id: string
  menu: 'header' | 'footer'
  label: string
  href: string
  visible: boolean
}

export interface MediaAsset {
  id: string
  name: string
  alt: string
  kind: 'hero' | 'banner' | 'collection' | 'product' | 'logo'
  tint: string
}

export interface InventoryMovement {
  id: string
  variantId: string
  delta: number
  reason: string
  sourceType: 'fulfillment' | 'cancellation' | 'adjustment'
  sourceId: string
  idempotencyKey: string
  at: string
}

export interface StoreBranch {
  id: string
  name: string
  address: string
}

export interface StoreSettings {
  legalName: string
  tradeName: string
  email: string
  phone: string
  address: string
  branches: StoreBranch[]
  timezone: 'Asia/Manila'
  currency: 'PHP'
  codEnabled: boolean
  bankInstructions: string
  eWalletInstructions: string
  cardManualNote: string
  paymentQr: string
  standardDeliveryFeeCentavos: number
  freeDeliveryThresholdCentavos: number
  jntRates: Record<ShippingZone, number>
  lbcRates: Record<ShippingZone, number>
  pickupEnabled: boolean
  pickupNote: string
  homepageTitle: string
  metaDescription: string
  stockPolicy: 'on_fulfillment'
  placeholderProductPhotos: boolean
}

export interface DemoUser {
  id: string
  name: string
  email: string
  role: 'admin' | 'customer'
  note: string
}

export interface SavedOrderView {
  id: string
  name: string
  tab: OrderTab
  payment: 'any' | PaymentStatus
  fulfillment: 'any' | FulfillmentStatus
  from: string
  to: string
}

export type OrderTab = 'all' | 'open' | 'unfulfilled' | 'unpaid' | 'completed' | 'cancelled' | 'archived'

export interface DemoState {
  products: Product[]
  collections: Collection[]
  customers: Customer[]
  orders: Order[]
  drafts: DraftOrder[]
  abandoned: AbandonedCheckout[]
  pages: PageDocument[]
  posts: BlogPost[]
  feedback: FeedbackItem[]
  sectionDraft: SectionBlock[]
  sectionPublished: SectionBlock[]
  navigation: NavItem[]
  media: MediaAsset[]
  movements: InventoryMovement[]
  settings: StoreSettings
  users: DemoUser[]
  savedViews: SavedOrderView[]
  cart: DraftLine[]
  cartChannel: 'online_store' | 'wholesale'
  checkoutReceipts: CheckoutReceipt[]
}

export type MutationResult =
  | { ok: true; state: DemoState; message?: string }
  | { ok: false; message: string }

export interface VariantInput {
  id?: string
  sku: string
  color: string
  storage: string
  ram: string
  model: string
  priceCentavos: number
  compareAtCentavos: number | null
  costCentavos: number | null
  wholesalePriceCentavos: number
  wholesaleMinQty: number
  stockQty: number
  lowStockThreshold: number
  trackInventory: boolean
  available: boolean
  tint: string
}

export interface ProductInput {
  title: string
  description: string
  brand: string
  category: string
  tags: string[]
  specs: { label: string; value: string }[]
  status: ProductStatus
  collectionIds: string[]
  seoTitle: string
  seoDescription: string
  slug: string
  image: string
  images: string[]
  variants: VariantInput[]
}

export const DEMO_AS_OF = '2026-12-06T12:00:00+08:00'
export const ACTOR = 'Store admin'
