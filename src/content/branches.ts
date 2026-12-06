import type { StoreBranch } from '../domain/types'

/** Owner-supplied branches, 6 Dec 2026. Spelling of City and Extension is corrected. */
export const storeBranches: StoreBranch[] = [
  { id: 'br_mg_tech', name: 'MG Tech Hub', address: 'Km 5 Milan St., Buhangin, Davao City' },
  { id: 'br_hanlex', name: 'Boss HanLex Gadget', address: 'C.M. Recto, Davao City' },
  { id: 'br_toril', name: 'Mayan Gadget', address: '3rd Floor, Gmall Toril, Lim St., Toril, Davao City' },
  { id: 'br_illustre', name: 'Mayan Gadget', address: 'Ground Floor, Gaisano Citi Mall, Illustre, Davao City' },
  { id: 'br_digos', name: 'Mayan Gadget', address: 'Luna Extension, Zone 3, Digos City' },
]

export const storeAddressSummary = storeBranches.map((branch) => `${branch.name} — ${branch.address}`).join('\n')

export const previousAddress = 'Quirino branch and Obrero branch, Davao del Sur. Street address was not supplied.'
