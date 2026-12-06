import type { DeliveryMethod, StoreSettings } from './types'

export type ShippingZone = 'mindanao' | 'visayas' | 'luzon' | 'manila' | 'island'

export const shippingZones: { id: ShippingZone; label: string }[] = [
  { id: 'mindanao', label: 'Davao and the rest of Mindanao' },
  { id: 'visayas', label: 'Visayas' },
  { id: 'luzon', label: 'Luzon' },
  { id: 'manila', label: 'Metro Manila' },
  { id: 'island', label: 'Island provinces' },
]

/** J&T Express Mindanao-origin rates for 500 g–1 kg, January 2025 published schedule. Amounts are centavos. */
export const defaultJntRates: Record<ShippingZone, number> = {
  mindanao: 15500,
  visayas: 17500,
  luzon: 19500,
  manila: 19500,
  island: 20500,
}

/** LBC published domestic figures: ₱155 small pouch within a provincial route, ₱335 own-pack cargo to Manila, Luzon, Visayas, and island routes (October 2026). Amounts are centavos. */
export const defaultLbcRates: Record<ShippingZone, number> = {
  mindanao: 15500,
  visayas: 33500,
  luzon: 33500,
  manila: 33500,
  island: 33500,
}

export function suggestZone(city: string, region: string): ShippingZone | null {
  const text = `${city} ${region}`.toLowerCase()
  if (!text.trim()) return null
  if (/cagayan de oro|\bcdo\b/.test(text)) return 'mindanao'
  if (/manila|quezon city|makati|pasig|taguig|mandaluyong|pasay|caloocan|para[nñ]aque|las pi[nñ]as|muntinlupa|valenzuela|malabon|navotas|san juan|marikina|pateros|metro manila|\bncr\b/.test(text)) return 'manila'
  if (/palawan|puerto princesa|batanes|masbate|romblon|marinduque|catanduanes|basilan|\bsulu\b|tawi/.test(text)) return 'island'
  if (/davao|digos|tagum|panabo|\bmati\b|samal|general santos|gensan|zamboanga|butuan|cotabato|bukidnon|surigao|iligan|ozamiz|dipolog|pagadian|kidapawan|koronadal|tacurong|malaybalay|mindanao/.test(text)) return 'mindanao'
  if (/cebu|iloilo|bacolod|tacloban|dumaguete|bohol|tagbilaran|leyte|ormoc|roxas|kalibo|negros|capiz|aklan|antique|biliran|siquijor|visayas/.test(text)) return 'visayas'
  if (/baguio|pampanga|angeles|bataan|bulacan|laguna|cavite|batangas|\brizal\b|bicol|\bnaga\b|legazpi|sorsogon|pangasinan|la union|ilocos|isabela|nueva ecija|tarlac|zambales|aurora|nueva vizcaya|luzon|\bcagayan\b/.test(text)) return 'luzon'
  return null
}

export function courierFee(settings: StoreSettings, method: DeliveryMethod, zone: ShippingZone): number {
  if (method === 'store_pickup') return 0
  if (method === 'jnt') return (settings.jntRates ?? defaultJntRates)[zone]
  if (method === 'lbc') return (settings.lbcRates ?? defaultLbcRates)[zone]
  return settings.standardDeliveryFeeCentavos
}
