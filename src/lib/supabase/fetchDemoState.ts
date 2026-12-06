import type {
  Address,
  DeliveryMethod,
  DemoState,
  Fulfillment,
  Order,
  OrderItem,
  PaymentRecord,
  Product,
  SectionBlock,
  Variant,
} from '../../domain/types'
import { createEmptyState } from '../../demo/emptyState'
import { storeAddressSummary, storeBranches } from '../../content/branches'
import { defaultJntRates, defaultLbcRates, type ShippingZone } from '../../domain/shipping'
import { supabase, supabasePublic } from './client'
import { resolveMediaRef } from './media'

function addressFromJson(raw: unknown): Address {
  const value = (raw ?? {}) as Partial<Address>
  return {
    name: value.name ?? '',
    email: value.email ?? '',
    phone: value.phone ?? '',
    line1: value.line1 ?? '',
    city: value.city ?? '',
    region: value.region ?? '',
    postal: value.postal ?? '',
  }
}

function sectionBlocks(rows: { section_key: string; sort_order: number; draft: SectionBlock; published: SectionBlock }[], field: 'draft' | 'published'): SectionBlock[] {
  return [...rows]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((row) => (field === 'draft' ? row.draft : row.published))
}

export async function fetchDemoState(admin: boolean): Promise<DemoState> {
  const db = admin ? supabase() : supabasePublic()
  if (!db) return createEmptyState()
  const empty = createEmptyState()

  const [
    settingsRes,
    sectionsRes,
    navigationRes,
    collectionsRes,
    productsRes,
    variantsRes,
    productCollectionsRes,
    productImagesRes,
  ] = await Promise.all([
    db.from('store_settings').select('*').eq('id', 'default').maybeSingle(),
    db.from('site_sections').select('section_key, sort_order, draft, published').order('sort_order'),
    db.from('navigation_items').select('*').order('sort_order'),
    db.from('collections').select('*').order('sort_order'),
    db.from('products').select('*'),
    db.from('product_variants').select('*'),
    db.from('product_collections').select('*'),
    db.from('product_images').select('*').order('sort_order'),
  ])

  if (settingsRes.error) throw settingsRes.error
  if (sectionsRes.error) throw sectionsRes.error
  if (navigationRes.error) throw navigationRes.error
  if (collectionsRes.error) throw collectionsRes.error
  if (productsRes.error) throw productsRes.error
  if (variantsRes.error) throw variantsRes.error
  if (productCollectionsRes.error) throw productCollectionsRes.error
  if (productImagesRes.error) throw productImagesRes.error

  const settingsRow = settingsRes.data
  const settings = settingsRow
    ? {
        legalName: settingsRow.legal_name,
        tradeName: settingsRow.trade_name,
        email: settingsRow.email,
        phone: settingsRow.phone,
        address: settingsRow.address || storeAddressSummary,
        branches: (settingsRow.branches as DemoState['settings']['branches']) ?? storeBranches,
        timezone: 'Asia/Manila' as const,
        currency: 'PHP' as const,
        codEnabled: settingsRow.cod_enabled,
        bankInstructions: settingsRow.bank_instructions,
        eWalletInstructions: settingsRow.ewallet_instructions,
        cardManualNote: settingsRow.card_manual_note,
        paymentQr: settingsRow.payment_qr_path
          ? resolveMediaRef(settingsRow.payment_qr_path, 'store-assets')
          : '',
        standardDeliveryFeeCentavos: settingsRow.standard_delivery_fee_centavos,
        freeDeliveryThresholdCentavos: settingsRow.free_delivery_threshold_centavos,
        jntRates: { ...defaultJntRates, ...(settingsRow.jnt_rates as object) },
        lbcRates: { ...defaultLbcRates, ...(settingsRow.lbc_rates as object) },
        pickupEnabled: settingsRow.pickup_enabled,
        pickupNote: settingsRow.pickup_note,
        homepageTitle: settingsRow.homepage_title,
        metaDescription: settingsRow.meta_description,
        stockPolicy: 'on_fulfillment' as const,
        placeholderProductPhotos: settingsRow.placeholder_product_photos,
      }
    : empty.settings

  const sectionRows = (sectionsRes.data ?? []) as { section_key: string; sort_order: number; draft: SectionBlock; published: SectionBlock }[]
  const sectionDraft = sectionRows.length ? sectionBlocks(sectionRows, 'draft') : empty.sectionDraft
  const sectionPublished = sectionRows.length ? sectionBlocks(sectionRows, 'published') : empty.sectionPublished

  const navigation = navigationRes.data?.length
    ? navigationRes.data.map((row) => ({
        id: row.id,
        menu: row.menu as 'header' | 'footer',
        label: row.label,
        href: row.href,
        visible: row.visible,
      }))
    : empty.navigation

  const variantsByProduct = new Map<string, Variant[]>()
  for (const row of variantsRes.data ?? []) {
    const variant: Variant = {
      id: row.id,
      sku: row.sku,
      color: row.color,
      storage: row.storage,
      ram: row.ram,
      model: row.model,
      priceCentavos: row.price_centavos,
      compareAtCentavos: row.compare_at_centavos,
      costCentavos: admin ? row.cost_centavos : null,
      wholesalePriceCentavos: row.wholesale_price_centavos,
      wholesaleMinQty: row.wholesale_min_qty,
      stockQty: row.stock_qty,
      lowStockThreshold: row.low_stock_threshold,
      trackInventory: row.track_inventory,
      available: row.available,
      tint: row.tint,
    }
    const list = variantsByProduct.get(row.product_id) ?? []
    list.push(variant)
    variantsByProduct.set(row.product_id, list)
  }

  const imagesByProduct = new Map<string, string[]>()
  for (const row of productImagesRes.data ?? []) {
    const list = imagesByProduct.get(row.product_id) ?? []
    list.push(resolveMediaRef(row.storage_path, 'catalog'))
    imagesByProduct.set(row.product_id, list)
  }

  const collectionIdsByProduct = new Map<string, string[]>()
  const productIdsByCollection = new Map<string, string[]>()
  for (const row of productCollectionsRes.data ?? []) {
    const productCollections = new Set(collectionIdsByProduct.get(row.product_id) ?? [])
    productCollections.add(row.collection_id)
    collectionIdsByProduct.set(row.product_id, [...productCollections])
    const collectionProducts = new Set(productIdsByCollection.get(row.collection_id) ?? [])
    collectionProducts.add(row.product_id)
    productIdsByCollection.set(row.collection_id, [...collectionProducts])
  }

  const products: Product[] = (productsRes.data ?? []).map((row) => {
    const loaded = imagesByProduct.get(row.id) ?? []
    const fallback = row.image_url || (row.image_path ? resolveMediaRef(row.image_path, 'catalog') : '')
    const images = loaded.length ? loaded : fallback ? [fallback] : []
    const image = images[0] ?? ''
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      brand: row.brand,
      category: row.category,
      tags: row.tags ?? [],
      specs: (row.specs as Product['specs']) ?? [],
      status: row.status,
      collectionIds: collectionIdsByProduct.get(row.id) ?? [],
      seoTitle: row.seo_title,
      seoDescription: row.seo_description,
      slug: row.slug,
      variants: variantsByProduct.get(row.id) ?? [],
      createdAt: row.created_at,
      image,
      images,
    }
  })

  const collections = (collectionsRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    slug: row.slug,
    image: row.image_url || (row.image_path ? resolveMediaRef(row.image_path, 'collections') : ''),
    tint: row.tint,
    published: row.published,
    productIds: productIdsByCollection.get(row.id) ?? [],
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
  }))

  const base: DemoState = {
    ...empty,
    settings,
    sectionDraft,
    sectionPublished,
    navigation,
    collections: collections.length ? collections : empty.collections,
    products,
    orders: [],
    customers: empty.customers,
    drafts: [],
    abandoned: [],
    pages: [],
    posts: [],
    feedback: [],
    media: [],
    movements: [],
    users: [],
    savedViews: [],
    cart: [],
    cartChannel: 'online_store',
    checkoutReceipts: [],
  }

  if (!admin) return base

  const adminDb = supabase()
  if (!adminDb) return base

  const [customersRes, notesRes, ordersRes, itemsRes, paymentsRes, fulfillmentsRes, fItemsRes, shipmentsRes, eventsRes, orderNotesRes, movementsRes, draftsRes, abandonedRes, pagesRes, postsRes, feedbackRes, mediaRes, viewsRes] =
    await Promise.all([
      adminDb.from('customers').select('*'),
      adminDb.from('customer_notes').select('*'),
      adminDb.from('orders').select('*').order('placed_at', { ascending: false }),
      adminDb.from('order_items').select('*'),
      adminDb.from('payments').select('*'),
      adminDb.from('fulfillments').select('*'),
      adminDb.from('fulfillment_items').select('*'),
      adminDb.from('shipments').select('*'),
      adminDb.from('order_events').select('*'),
      adminDb.from('order_notes').select('*'),
      adminDb.from('inventory_movements').select('*').order('created_at', { ascending: false }),
      adminDb.from('draft_orders').select('*'),
      adminDb.from('abandoned_checkouts').select('*'),
      adminDb.from('pages').select('*'),
      adminDb.from('blog_posts').select('*'),
      adminDb.from('feedback').select('*'),
      adminDb.from('media_assets').select('*'),
      adminDb.from('saved_order_views').select('*'),
    ])

  for (const result of [customersRes, notesRes, ordersRes, itemsRes, paymentsRes, fulfillmentsRes, fItemsRes, shipmentsRes, eventsRes, orderNotesRes, movementsRes, draftsRes, abandonedRes, pagesRes, postsRes, feedbackRes, mediaRes, viewsRes]) {
    if (result.error) throw result.error
  }

  const notesByCustomer = new Map<string, { id: string; at: string; body: string }[]>()
  for (const row of notesRes.data ?? []) {
    const list = notesByCustomer.get(row.customer_id) ?? []
    list.push({ id: row.id, at: row.created_at, body: row.body })
    notesByCustomer.set(row.customer_id, list)
  }

  base.customers = (customersRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    kind: row.kind,
    registeredAt: row.registered_at,
    notes: notesByCustomer.get(row.id) ?? [],
    address: addressFromJson(row.address),
  }))

  const itemsByOrder = new Map<string, OrderItem[]>()
  for (const row of itemsRes.data ?? []) {
    const item: OrderItem = {
      id: row.id,
      variantId: row.variant_id,
      productId: row.product_id,
      title: row.title,
      variantLabel: row.variant_label,
      sku: row.sku,
      tint: row.tint,
      device: row.device_kind,
      unitPriceCentavos: row.unit_price_centavos,
      quantity: row.quantity,
      fulfilledQty: row.fulfilled_qty,
    }
    itemsByOrder.set(row.order_id, [...(itemsByOrder.get(row.order_id) ?? []), item])
  }

  const paymentsByOrder = new Map<string, PaymentRecord[]>()
  for (const row of paymentsRes.data ?? []) {
    const payment: PaymentRecord = {
      id: row.id,
      entryType: row.entry_type,
      method: row.method,
      amountCentavos: row.amount_centavos,
      state: row.state,
      createdAt: row.created_at,
      note: row.note,
      ...(row.proof_path ? { proof: resolveMediaRef(row.proof_path, 'payment-proofs') } : {}),
    }
    paymentsByOrder.set(row.order_id, [...(paymentsByOrder.get(row.order_id) ?? []), payment])
  }

  const fItemsByFulfillment = new Map<string, { orderItemId: string; quantity: number }[]>()
  for (const row of fItemsRes.data ?? []) {
    fItemsByFulfillment.set(row.fulfillment_id, [...(fItemsByFulfillment.get(row.fulfillment_id) ?? []), { orderItemId: row.order_item_id, quantity: row.quantity }])
  }

  const shipmentByFulfillment = new Map<string, Fulfillment['shipment']>()
  for (const row of shipmentsRes.data ?? []) {
    shipmentByFulfillment.set(row.fulfillment_id, {
      id: row.id,
      status: row.status,
      courier: row.courier,
      trackingNumber: row.tracking_number,
      trackingUrl: row.tracking_url,
      shippedAt: row.shipped_at,
      deliveredAt: row.delivered_at,
    })
  }

  const fulfillmentsByOrder = new Map<string, Fulfillment[]>()
  for (const row of fulfillmentsRes.data ?? []) {
    const fulfillment: Fulfillment = {
      id: row.id,
      idempotencyKey: row.idempotency_key,
      items: fItemsByFulfillment.get(row.id) ?? [],
      shipment: shipmentByFulfillment.get(row.id) ?? {
        id: `shp_${row.id}`,
        status: 'preparing',
        courier: '',
        trackingNumber: '',
        trackingUrl: '',
        shippedAt: null,
        deliveredAt: null,
      },
      note: row.note,
      createdAt: row.created_at,
    }
    fulfillmentsByOrder.set(row.order_id, [...(fulfillmentsByOrder.get(row.order_id) ?? []), fulfillment])
  }

  const eventsByOrder = new Map<string, Order['events']>()
  for (const row of eventsRes.data ?? []) {
    eventsByOrder.set(row.order_id, [...(eventsByOrder.get(row.order_id) ?? []), { id: row.id, at: row.created_at, actor: row.actor, message: row.message }])
  }

  const orderNotesByOrder = new Map<string, Order['notes']>()
  for (const row of orderNotesRes.data ?? []) {
    orderNotesByOrder.set(row.order_id, [...(orderNotesByOrder.get(row.order_id) ?? []), { id: row.id, at: row.created_at, body: row.body }])
  }

  base.orders = (ordersRes.data ?? []).map((row) => ({
    id: row.id,
    number: row.order_number,
    createdAt: row.placed_at,
    channel: row.channel,
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    fulfillmentStatus: row.fulfillment_status,
    fulfillmentHold: row.fulfillment_hold,
    archivedFrom: row.archived_from,
    customerId: row.customer_id,
    items: itemsByOrder.get(row.id) ?? [],
    discountCentavos: row.discount_centavos,
    shippingCentavos: row.shipping_centavos,
    subtotalCentavos: row.subtotal_centavos,
    totalCentavos: row.total_centavos,
    payments: paymentsByOrder.get(row.id) ?? [],
    fulfillments: fulfillmentsByOrder.get(row.id) ?? [],
    events: eventsByOrder.get(row.id) ?? [],
    notes: orderNotesByOrder.get(row.id) ?? [],
    shipping: addressFromJson(row.shipping),
    billing: addressFromJson(row.billing),
    deliveryMethod: row.delivery_method as DeliveryMethod,
    ...(row.shipping_zone ? { shippingZone: row.shipping_zone as ShippingZone } : {}),
  }))

  base.movements = (movementsRes.data ?? []).map((row) => ({
    id: row.id,
    variantId: row.variant_id,
    delta: row.quantity_delta,
    reason: row.reason,
    sourceType: row.source_type,
    sourceId: row.source_id,
    idempotencyKey: row.idempotency_key,
    at: row.created_at,
  }))

  base.drafts = (draftsRes.data ?? []).map((row) => ({
    id: row.id,
    number: row.draft_number,
    customerId: row.customer_id,
    channel: row.channel,
    lines: row.lines as DemoState['drafts'][number]['lines'],
    note: row.note,
    updatedAt: row.updated_at,
  }))

  base.abandoned = (abandonedRes.data ?? []).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    customerLabel: row.customer_label,
    email: row.email,
    lines: row.lines as DemoState['abandoned'][number]['lines'],
    summary: row.summary,
    totalCentavos: row.total_centavos,
    updatedAt: row.updated_at,
    status: row.status,
    recoveryNote: row.recovery_note,
  }))

  base.pages = (pagesRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    body: row.body,
    status: row.status,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    policy: row.is_policy,
  }))

  base.posts = (postsRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    body: row.body,
    status: row.status,
    updatedAt: row.updated_at,
  }))

  base.feedback = (feedbackRes.data ?? []).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    rating: row.rating,
    body: row.body,
    status: row.status,
    createdAt: row.created_at,
  }))

  base.media = (mediaRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    alt: row.alt,
    kind: row.kind as DemoState['media'][number]['kind'],
    tint: row.tint,
  }))

  base.savedViews = (viewsRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    tab: row.tab as DemoState['savedViews'][number]['tab'],
    payment: row.payment as DemoState['savedViews'][number]['payment'],
    fulfillment: row.fulfillment as DemoState['savedViews'][number]['fulfillment'],
    from: row.from_date,
    to: row.to_date,
  }))

  return base
}