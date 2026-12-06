import { DeviceArt } from '../DeviceArt'
import type { OrderItem, Product } from '../../domain/types'
import { placeholderPhonePhoto } from '../../features/storefront/phonePhotos'
import { ProductThumb } from './ProductThumb'

export function OrderLineThumb({ item, product }: { item: OrderItem; product?: Product }) {
  if (product) {
    return <ProductThumb product={product} />
  }
  const src = placeholderPhonePhoto(item.title)
  if (src) {
    return <img src={src} alt="" className="h-full w-full object-contain" />
  }
  return <DeviceArt kind={item.device} tint={item.tint} label="" />
}