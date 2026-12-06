import type { Collection } from '../domain/types'

export const defaultCollectionCovers: Record<string, string> = {
  smartphones: '/images/collections/smartphones.webp',
  tablets: '/images/collections/tablets.webp',
  laptops: '/images/collections/laptops.webp',
  wearables: '/images/collections/wearables.webp',
  audio: '/images/collections/audio.webp',
  accessories: '/images/collections/accessories.webp',
}

export function collectionCover(collection: Pick<Collection, 'slug' | 'image'>) {
  return collection.image || defaultCollectionCovers[collection.slug] || ''
}
