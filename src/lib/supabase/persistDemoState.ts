import type { DemoState, Order } from '../../domain/types'
import { supabase } from './client'
import { ensureStoredImage } from './media'

async function splitImage(bucket: string, pathPrefix: string, value: string) {
  if (!value) return { path: '', url: '' }
  try {
    if (value.startsWith('data:image/')) {
      const stored = await ensureStoredImage(bucket, `${pathPrefix}-${crypto.randomUUID()}.webp`, value)
      return { path: stored.path, url: stored.url }
    }
    if (value.includes('/storage/v1/object/public/')) {
      const tail = value.split('/storage/v1/object/public/')[1] ?? ''
      const slash = tail.indexOf('/')
      const path = slash >= 0 ? tail.slice(slash + 1) : ''
      return { path, url: value }
    }
    if (value.startsWith('/')) return { path: '', url: value }
    return { path: value, url: '' }
  } catch {
    if (value.startsWith('/') || value.startsWith('http')) return { path: '', url: value }
    return { path: '', url: '' }
  }
}

async function persistSettings(state: DemoState) {
  const db = supabase()
  if (!db) return
  let paymentQrPath = ''
  if (state.settings.paymentQr) {
    const stored = await splitImage('store-assets', 'payment-qr', state.settings.paymentQr)
    paymentQrPath = stored.path
  }
  const { error } = await db.from('store_settings').upsert({
    id: 'default',
    legal_name: state.settings.legalName,
    trade_name: state.settings.tradeName,
    email: state.settings.email,
    phone: state.settings.phone,
    address: state.settings.address,
    branches: state.settings.branches,
    cod_enabled: state.settings.codEnabled,
    bank_instructions: state.settings.bankInstructions,
    ewallet_instructions: state.settings.eWalletInstructions,
    card_manual_note: state.settings.cardManualNote,
    payment_qr_path: paymentQrPath,
    standard_delivery_fee_centavos: state.settings.standardDeliveryFeeCentavos,
    free_delivery_threshold_centavos: state.settings.freeDeliveryThresholdCentavos,
    jnt_rates: state.settings.jntRates,
    lbc_rates: state.settings.lbcRates,
    pickup_enabled: state.settings.pickupEnabled,
    pickup_note: state.settings.pickupNote,
    homepage_title: state.settings.homepageTitle,
    meta_description: state.settings.metaDescription,
    placeholder_product_photos: state.settings.placeholderProductPhotos,
    updated_at: new Date().toISOString(),
  })
  if (error) throw error
}

async function persistSections(state: DemoState) {
  const db = supabase()
  if (!db) return
  const rows = state.sectionDraft.map((draft, index) => {
    const published = state.sectionPublished.find((section) => section.key === draft.key) ?? draft
    return {
      section_key: draft.key,
      sort_order: index,
      draft,
      published,
      updated_at: new Date().toISOString(),
    }
  })
  const { error } = await db.from('site_sections').upsert(rows)
  if (error) throw error
}

async function persistNavigation(state: DemoState) {
  const db = supabase()
  if (!db) return
  const keepIds = new Set(state.navigation.map((item) => item.id))
  for (const [index, item] of state.navigation.entries()) {
    const { error } = await db.from('navigation_items').upsert({
      id: item.id,
      menu: item.menu,
      label: item.label,
      href: item.href,
      visible: item.visible,
      sort_order: index,
    })
    if (error) throw error
  }
  const { data: existing } = await db.from('navigation_items').select('id')
  const removeIds = (existing ?? []).map((row) => row.id).filter((id) => !keepIds.has(id))
  if (removeIds.length) {
    const { error: deleteError } = await db.from('navigation_items').delete().in('id', removeIds)
    if (deleteError) throw deleteError
  }
}

async function persistCatalog(state: DemoState) {
  const db = supabase()
  if (!db) return

  for (const [collectionIndex, collection] of state.collections.entries()) {
    const image = await splitImage('collections', `covers/${collection.id}`, collection.image)
    const { error } = await db.from('collections').upsert({
      id: collection.id,
      slug: collection.slug,
      title: collection.title,
      description: collection.description,
      image_path: image.path,
      image_url: image.url || collection.image,
      tint: collection.tint,
      published: collection.published,
      seo_title: collection.seoTitle,
      seo_description: collection.seoDescription,
      sort_order: collectionIndex + 1,
      updated_at: new Date().toISOString(),
    })
    if (error) throw error
  }

  for (const product of state.products) {
    const gallery = product.images?.length ? product.images : product.image ? [product.image] : []
    const primary = gallery[0] ?? ''
    const primaryStored = await splitImage('catalog', `products/${product.id}/primary`, primary)
    const { error } = await db.from('products').upsert({
      id: product.id,
      slug: product.slug,
      title: product.title,
      description: product.description,
      brand: product.brand,
      category: product.category,
      tags: product.tags,
      specs: product.specs,
      status: product.status,
      seo_title: product.seoTitle,
      seo_description: product.seoDescription,
      image_path: primaryStored.path,
      image_url: primaryStored.url,
      created_at: product.createdAt,
      updated_at: new Date().toISOString(),
    })
    if (error) throw error

    const keepImageIds: string[] = []
    for (let index = 0; index < gallery.length; index += 1) {
      const stored = await splitImage('catalog', `products/${product.id}/${index}`, gallery[index])
      const rowId = `img_${product.id}_${index}`
      keepImageIds.push(rowId)
      const { error: imageError } = await db.from('product_images').upsert({
        id: rowId,
        product_id: product.id,
        storage_path: stored.path || gallery[index],
        alt: product.title,
        sort_order: index,
      })
      if (imageError) throw imageError
    }
    const { data: existingImages } = await db.from('product_images').select('id').eq('product_id', product.id)
    const removeImageIds = (existingImages ?? []).map((row) => row.id).filter((id) => !keepImageIds.includes(id))
    if (removeImageIds.length) await db.from('product_images').delete().in('id', removeImageIds)

    for (const variant of product.variants) {
      const { error: variantError } = await db.from('product_variants').upsert({
        id: variant.id,
        product_id: product.id,
        sku: variant.sku,
        color: variant.color,
        storage: variant.storage,
        ram: variant.ram,
        model: variant.model,
        device_kind: deviceForCategory(product.category),
        price_centavos: variant.priceCentavos,
        compare_at_centavos: variant.compareAtCentavos,
        cost_centavos: variant.costCentavos,
        wholesale_price_centavos: variant.wholesalePriceCentavos,
        wholesale_min_qty: variant.wholesaleMinQty,
        stock_qty: variant.stockQty,
        low_stock_threshold: variant.lowStockThreshold,
        track_inventory: variant.trackInventory,
        available: variant.available,
        tint: variant.tint,
      })
      if (variantError) throw variantError
    }

    const keepIds = new Set(product.variants.map((variant) => variant.id))
    const { data: existingVariants } = await db.from('product_variants').select('id').eq('product_id', product.id)
    const removeIds = (existingVariants ?? []).map((row) => row.id).filter((id) => !keepIds.has(id))
    if (removeIds.length) {
      await db.from('product_variants').delete().in('id', removeIds)
    }
  }

  const keepProductIds = new Set(state.products.map((product) => product.id))
  const { data: existingProducts } = await db.from('products').select('id')
  const removeProductIds = (existingProducts ?? []).map((row) => row.id).filter((id) => !keepProductIds.has(id))
  if (removeProductIds.length) {
    const { error: removeProductsError } = await db.from('products').delete().in('id', removeProductIds)
    if (removeProductsError) throw removeProductsError
  }

  for (const collection of state.collections) {
    const productIds = [...new Set(collection.productIds)]
    if (productIds.length) {
      const { error: upsertError } = await db.from('product_collections').upsert(
        productIds.map((productId, sortOrder) => ({
          collection_id: collection.id,
          product_id: productId,
          sort_order: sortOrder,
        })),
        { onConflict: 'collection_id,product_id' },
      )
      if (upsertError) throw upsertError
    }
    const keep = new Set(productIds)
    const { data: existingLinks, error: selectError } = await db
      .from('product_collections')
      .select('product_id')
      .eq('collection_id', collection.id)
    if (selectError) throw selectError
    const removeProductIds = (existingLinks ?? []).map((row) => row.product_id).filter((id) => !keep.has(id))
    if (removeProductIds.length) {
      const { error: removeError } = await db
        .from('product_collections')
        .delete()
        .eq('collection_id', collection.id)
        .in('product_id', removeProductIds)
      if (removeError) throw removeError
    }
  }
}

function deviceForCategory(category: string): string {
  const map: Record<string, string> = {
    Smartphones: 'phone',
    Tablets: 'tablet',
    Laptops: 'laptop',
    Wearables: 'watch',
    Audio: 'audio',
    Accessories: 'accessory',
  }
  return map[category] ?? 'phone'
}

async function persistOrderGraph(order: Order) {
  const db = supabase()
  if (!db) return

  const { error: orderError } = await db.from('orders').upsert({
    id: order.id,
    order_number: order.number,
    customer_id: order.customerId,
    channel: order.channel,
    order_status: order.orderStatus,
    payment_status: order.paymentStatus,
    fulfillment_status: order.fulfillmentStatus,
    fulfillment_hold: order.fulfillmentHold,
    archived_from: order.archivedFrom,
    delivery_method: order.deliveryMethod,
    shipping_zone: order.shippingZone ?? null,
    subtotal_centavos: order.subtotalCentavos,
    discount_centavos: order.discountCentavos,
    shipping_centavos: order.shippingCentavos,
    total_centavos: order.totalCentavos,
    shipping: order.shipping,
    billing: order.billing,
    placed_at: order.createdAt,
  })
  if (orderError) throw orderError

  await db.from('order_items').delete().eq('order_id', order.id)
  if (order.items.length) {
    const { error } = await db.from('order_items').insert(
      order.items.map((item) => ({
        id: item.id,
        order_id: order.id,
        variant_id: item.variantId,
        product_id: item.productId,
        title: item.title,
        variant_label: item.variantLabel,
        sku: item.sku,
        tint: item.tint,
        device_kind: item.device,
        unit_price_centavos: item.unitPriceCentavos,
        quantity: item.quantity,
        fulfilled_qty: item.fulfilledQty,
      })),
    )
    if (error) throw error
  }

  await db.from('payments').delete().eq('order_id', order.id)
  for (const payment of order.payments) {
    let proofPath = ''
    if (payment.proof?.startsWith('data:image/')) {
      try {
        const stored = await ensureStoredImage('payment-proofs', `orders/${order.id}/${payment.id}.webp`, payment.proof)
        proofPath = stored.path
      } catch {
        proofPath = ''
      }
    } else {
      const fromPath = payment.proof?.includes('/payment-proofs/')
        ? payment.proof.split('/payment-proofs/')[1]?.split('?')[0] ?? ''
        : payment.proof ?? ''
      if (fromPath && !fromPath.startsWith('data:') && !fromPath.startsWith('http')) proofPath = fromPath.replace(/^\//, '')
    }
    const { error } = await db.from('payments').insert({
      id: payment.id,
      order_id: order.id,
      entry_type: payment.entryType,
      method: payment.method,
      amount_centavos: payment.amountCentavos,
      state: payment.state,
      note: payment.note,
      proof_path: proofPath,
      created_at: payment.createdAt,
      confirmed_at: payment.state === 'confirmed' ? payment.createdAt : null,
    })
    if (error) throw error
  }

  await db.from('fulfillments').delete().eq('order_id', order.id)
  for (const fulfillment of order.fulfillments) {
    const { error: fError } = await db.from('fulfillments').insert({
      id: fulfillment.id,
      order_id: order.id,
      idempotency_key: fulfillment.idempotencyKey,
      note: fulfillment.note,
      created_at: fulfillment.createdAt,
    })
    if (fError) throw fError
    if (fulfillment.items.length) {
      const { error } = await db.from('fulfillment_items').insert(
        fulfillment.items.map((item) => ({
          fulfillment_id: fulfillment.id,
          order_item_id: item.orderItemId,
          quantity: item.quantity,
        })),
      )
      if (error) throw error
    }
    await db.from('shipments').upsert({
      id: fulfillment.shipment.id,
      fulfillment_id: fulfillment.id,
      status: fulfillment.shipment.status,
      courier: fulfillment.shipment.courier,
      tracking_number: fulfillment.shipment.trackingNumber,
      tracking_url: fulfillment.shipment.trackingUrl,
      shipped_at: fulfillment.shipment.shippedAt,
      delivered_at: fulfillment.shipment.deliveredAt,
    })
  }

  await db.from('order_events').delete().eq('order_id', order.id)
  if (order.events.length) {
    const { error } = await db.from('order_events').insert(
      order.events.map((event) => ({
        id: event.id,
        order_id: order.id,
        actor: event.actor,
        message: event.message,
        created_at: event.at,
      })),
    )
    if (error) throw error
  }

  await db.from('order_notes').delete().eq('order_id', order.id)
  if (order.notes.length) {
    const { error } = await db.from('order_notes').insert(
      order.notes.map((note) => ({
        id: note.id,
        order_id: order.id,
        body: note.body,
        created_at: note.at,
      })),
    )
    if (error) throw error
  }
}

async function persistCustomers(state: DemoState) {
  const db = supabase()
  if (!db) return
  for (const customer of state.customers) {
    const { error } = await db.from('customers').upsert({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      kind: customer.kind,
      registered_at: customer.registeredAt,
      address: customer.address,
    })
    if (error) throw error
    await db.from('customer_notes').delete().eq('customer_id', customer.id)
    if (customer.notes.length) {
      const { error: noteError } = await db.from('customer_notes').insert(
        customer.notes.map((note) => ({
          id: note.id,
          customer_id: customer.id,
          body: note.body,
          created_at: note.at,
        })),
      )
      if (noteError) throw noteError
    }
  }
}

async function persistInventoryOps(state: DemoState) {
  const db = supabase()
  if (!db) return

  for (const movement of state.movements) {
    const { error } = await db.from('inventory_movements').upsert({
      id: movement.id,
      variant_id: movement.variantId,
      quantity_delta: movement.delta,
      reason: movement.reason,
      source_type: movement.sourceType,
      source_id: movement.sourceId,
      idempotency_key: movement.idempotencyKey,
      created_at: movement.at,
    })
    if (error) throw error
  }

  for (const draft of state.drafts) {
    const { error } = await db.from('draft_orders').upsert({
      id: draft.id,
      draft_number: draft.number,
      customer_id: draft.customerId,
      channel: draft.channel,
      lines: draft.lines,
      note: draft.note,
      updated_at: draft.updatedAt,
    })
    if (error) throw error
  }

  for (const row of state.abandoned) {
    const { error } = await db.from('abandoned_checkouts').upsert({
      id: row.id,
      customer_id: row.customerId,
      customer_label: row.customerLabel,
      email: row.email,
      lines: row.lines,
      summary: row.summary,
      total_centavos: row.totalCentavos,
      status: row.status,
      recovery_note: row.recoveryNote,
      updated_at: row.updatedAt,
    })
    if (error) throw error
  }
}

async function persistSiteExtras(state: DemoState) {
  const db = supabase()
  if (!db) return

  for (const page of state.pages) {
    const { error } = await db.from('pages').upsert({
      id: page.id,
      slug: page.slug,
      title: page.title,
      body: page.body,
      status: page.status,
      seo_title: page.seoTitle,
      seo_description: page.seoDescription,
      is_policy: page.policy,
      updated_at: new Date().toISOString(),
    })
    if (error) throw error
  }

  for (const post of state.posts) {
    const { error } = await db.from('blog_posts').upsert({
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      body: post.body,
      status: post.status,
      updated_at: post.updatedAt,
    })
    if (error) throw error
  }

  for (const item of state.feedback) {
    const { error } = await db.from('feedback').upsert({
      id: item.id,
      customer_id: item.customerId,
      rating: item.rating,
      body: item.body,
      status: item.status,
      created_at: item.createdAt,
    })
    if (error) throw error
  }

  for (const asset of state.media) {
    const { error } = await db.from('media_assets').upsert({
      id: asset.id,
      name: asset.name,
      alt: asset.alt,
      kind: asset.kind,
      tint: asset.tint,
      storage_path: '',
    })
    if (error) throw error
  }

  await db.from('saved_order_views').delete().not('id', 'is', null)
  if (state.savedViews.length) {
    const { error } = await db.from('saved_order_views').insert(
      state.savedViews.map((view) => ({
        id: view.id,
        name: view.name,
        tab: view.tab,
        payment: view.payment,
        fulfillment: view.fulfillment,
        from_date: view.from,
        to_date: view.to,
      })),
    )
    if (error) throw error
  }
}

async function persistRest(state: DemoState) {
  await persistInventoryOps(state)
  await persistSiteExtras(state)
}

export async function persistSettingsState(state: DemoState): Promise<void> {
  await persistSettings(state)
}

/** Catalog + settings only — used after product/collection saves so a navigation wipe cannot block sync. */
export async function persistCatalogState(state: DemoState): Promise<void> {
  await persistSettings(state)
  await persistCatalog(state)
}

export async function persistContentState(state: DemoState): Promise<void> {
  await persistSections(state)
  await persistNavigation(state)
}

/** Orders, customers, inventory movements, drafts — no media_assets or full catalog wipe. */
export async function persistInventoryOpsState(state: DemoState): Promise<void> {
  await persistInventoryOps(state)
}

export async function persistAdminOpsState(state: DemoState): Promise<void> {
  await persistCustomers(state)
  for (const order of state.orders) {
    await persistOrderGraph(order)
  }
  await persistInventoryOps(state)
}

export async function persistSiteExtrasState(state: DemoState): Promise<void> {
  await persistSiteExtras(state)
}

export async function persistDemoState(state: DemoState): Promise<void> {
  await persistSettings(state)
  await persistSections(state)
  await persistNavigation(state)
  await persistCatalog(state)
  await persistCustomers(state)
  for (const order of state.orders) {
    await persistOrderGraph(order)
  }
  await persistRest(state)
}

export async function pushPlacedOrder(order: Order): Promise<void> {
  await persistOrderGraph(order)
}

export async function removeOrderFromSupabase(orderId: string): Promise<void> {
  const db = supabase()
  if (!db) return
  const { error } = await db.from('orders').delete().eq('id', orderId)
  if (error) throw error
}