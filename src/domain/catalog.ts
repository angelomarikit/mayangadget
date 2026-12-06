import type { Collection, DemoState, Product } from './types'

export function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids.filter(Boolean))]
}

const categoryCollectionId: Record<string, string> = {
  Smartphones: 'col_phones',
  Tablets: 'col_tablets',
  Laptops: 'col_computers',
  Wearables: 'col_wearables',
  Audio: 'col_audio',
  Accessories: 'col_accessories',
}

/** When none are chosen, put the product in the collection that matches its category. */
export function resolveProductCollectionIds(state: DemoState, category: string, selected: string[]): string[] {
  if (selected.length) return selected
  const id = categoryCollectionId[category.trim()]
  if (!id) return selected
  return state.collections.some((collection) => collection.id === id) ? [id] : selected
}

/** Homepage sections: honor manual picks, but show all active products if picks are missing or stale. */
export function resolveSectionProducts(active: Product[], productIds: string[]): Product[] {
  if (!productIds.length) return active
  const picked = productIds.flatMap((id) => active.filter((product) => product.id === id))
  return picked.length ? picked : active
}

/** Collection pages: membership from collection list or product.collectionIds (keeps admin + DB in sync). */
export function productsInCollection(state: DemoState, collection: Collection): Product[] {
  const fromList = new Set(collection.productIds)
  const rows = state.products.filter(
    (product) =>
      product.status === 'active' &&
      (fromList.has(product.id) || product.collectionIds.includes(collection.id)),
  )
  const order = new Map(collection.productIds.map((id, index) => [id, index]))
  return [...rows].sort((a, b) => {
    const ao = order.has(a.id) ? order.get(a.id)! : Number.MAX_SAFE_INTEGER
    const bo = order.has(b.id) ? order.get(b.id)! : Number.MAX_SAFE_INTEGER
    if (ao !== bo) return ao - bo
    return a.title.localeCompare(b.title)
  })
}