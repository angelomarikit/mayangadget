import type { DemoState } from '../../domain/types'
import type { StoreNavLink } from './StoreNav'

const fallbackHeader: StoreNavLink[] = [
  { id: 'nav_phones', label: 'Smartphones', href: '/collections/smartphones', internal: true },
  { id: 'nav_wholesale', label: 'Wholesale', href: '/wholesale', internal: true },
  { id: 'nav_tablets', label: 'Tablets', href: '/collections/tablets', internal: true },
  { id: 'nav_audio', label: 'Audio', href: '/collections/audio', internal: true },
  { id: 'nav_wear', label: 'Wearables', href: '/collections/wearables', internal: true },
]

/** Primary storefront header links — Home, Collections, then menu items from the database. */
export function buildStoreNavLinks(state: DemoState): StoreNavLink[] {
  const header = state.navigation
    .filter((item) => item.menu === 'header' && item.visible)
    .map((item) => ({
      id: item.id,
      label: item.label,
      href: item.href,
      internal: item.href.startsWith('/'),
    }))
  const menu = header.length ? header : fallbackHeader
  return [
    { id: 'nav_home', label: 'Home', href: '/', internal: true },
    { id: 'nav_collections', label: 'Collections', href: '/collections', internal: true },
    ...menu,
  ]
}