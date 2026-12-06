import { DeviceArt } from '../DeviceArt'
import type { DeviceKind, Product } from '../../domain/types'
import { placeholderPhonePhoto } from '../../features/storefront/phonePhotos'

const deviceFor: Record<string, DeviceKind> = {
  Smartphones: 'phone',
  Tablets: 'tablet',
  Laptops: 'laptop',
  Wearables: 'watch',
  Audio: 'audio',
  Accessories: 'accessory',
}

export function ProductThumb({ product }: { product: Product }) {
  const kind = deviceFor[product.category] ?? 'phone'
  const tint = product.variants[0]?.tint ?? '#0647b8'
  const src = product.image || product.images?.[0] || placeholderPhonePhoto(product.title)
  if (src) {
    return <img src={src} alt="" className="h-full w-full object-contain" />
  }
  return <DeviceArt kind={kind} tint={tint} label="" />
}