import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  addOrderNote,
  adjustInventory,
  archiveProduct,
  archiveOrders,
  cancelOrder,
  deleteOrder,
  completeOrder,
  convertDraft,
  createFulfillment,
  recordRecovery,
  recoverAbandoned,
  changeCart,
  placeCheckout,
  saveDraft,
  discardSectionDraft,
  markOrderPaid,
  publishSections,
  recordPartialPayment,
  recordRefund,
  saveCollection,
  deleteProduct,
  saveProduct,
  setFulfillmentHold,
  unarchiveOrder,
  updateShipment,
} from '../domain/commerce'
import { moderateFeedback, replaceSectionDraft, savePage, savePost } from '../domain/content'
import type { CheckoutRequest, CustomerKind, DemoState, DraftOrder, MutationResult, ProductInput, SavedOrderView, SectionBlock, ShipmentStatus } from '../domain/types'
import { previousAddress, storeAddressSummary, storeBranches } from '../content/branches'
import { defaultCollectionCovers } from '../content/collectionCovers'
import { customerPhotos } from '../content/customerPhotos'
import { createEmptyState } from './emptyState'
import { createSeed } from './seed'
import { useAuth } from '../auth/AuthProvider'
import { isSupabaseConfigured } from '../lib/supabase/client'
import { describeSupabaseError, shouldAnnounceSyncFailure } from '../lib/supabase/errors'
import {
  loadStoreStateFromSupabase,
  pushPlacedOrder,
  saveAdminOpsToSupabase,
  saveCatalogToSupabase,
  saveContentToSupabase,
  saveSettingsToSupabase,
  saveSiteExtrasToSupabase,
  cancelPendingPersist,
  deleteOrderFromSupabase,
  saveStoreStateToSupabase,
} from '../lib/supabase/storeState'

const STORAGE_KEY = 'mayan-gadget-v5'

interface Toast {
  id: string
  message: string
  tone: 'ok' | 'error'
}

interface DemoApi {
  reset: () => void
  apply: (mutator: (state: DemoState) => MutationResult) => MutationResult
  notify: (message: string, tone?: 'ok' | 'error') => void
  markPaid: (orderId: string) => void
  partialPay: (orderId: string, amount: number) => void
  refund: (orderId: string, amount: number) => void
  fulfill: (input: Parameters<typeof createFulfillment>[1]) => MutationResult
  updateShipment: (fulfillmentId: string, patch: { status?: ShipmentStatus; courier?: string; trackingNumber?: string; trackingUrl?: string }) => void
  hold: (orderId: string, value: boolean) => void
  cancel: (orderId: string, reason: string) => MutationResult
  deleteOrder: (orderId: string) => MutationResult
  complete: (orderId: string) => void
  archive: (orderIds: string[]) => void
  unarchive: (orderId: string) => void
  addNote: (orderId: string, body: string) => void
  saveProduct: (input: ProductInput, id: string | null) => MutationResult
  deleteProduct: (productId: string) => MutationResult
  archiveProduct: (productId: string) => MutationResult
  adjustInventory: (input: { variantId: string; delta: number; reason: string; idempotencyKey: string }) => MutationResult
  saveCollection: (input: Parameters<typeof saveCollection>[1]) => MutationResult
  setSections: (sections: SectionBlock[]) => void
  publishSections: () => void
  discardSections: () => void
  savePage: (page: DemoState['pages'][number]) => MutationResult
  savePost: (post: DemoState['posts'][number]) => MutationResult
  moderate: (id: string, status: 'published' | 'rejected' | 'pending') => void
  convertDraft: (id: string) => void
  saveDraft: (draft: DraftOrder) => MutationResult
  setCartQuantity: (variantId: string, quantity: number, channel?: 'online_store' | 'wholesale') => MutationResult
  placeCheckout: (request: CheckoutRequest) => MutationResult
  placeWholesale: (draft: DraftOrder) => MutationResult
  recordRecovery: (id: string, note: string) => void
  recoverAbandoned: (id: string) => void
  setCustomerKind: (customerId: string, kind: CustomerKind) => void
  addCustomerNote: (customerId: string, body: string) => void
  addUser: (name: string, email: string) => void
  saveSettings: (settings: DemoState['settings']) => void
  saveNavigation: (navigation: DemoState['navigation']) => void
  addMedia: (name: string) => void
  saveView: (view: SavedOrderView) => void
  deleteView: (id: string) => void
}

const previousPages: Record<string, string> = {
  about: 'MAYAN GADGET is the trade name of Mhayan Cellphone and Accessories Store. Public notices name a Quirino branch and an Obrero branch in Davao del Sur. A street address was not supplied, so this page does not invent one. Catalog prices and on-hand counts in this preview are the working demonstration list, not a published price list or a warehouse count.',
  contact: 'Branches named in public notices: Quirino and Obrero, Davao del Sur. Street address, public phone, and public email were not supplied. The address and phone stored in settings are working records the owner can replace. This page is a draft and is not published.',
  'shipping-policy': 'Working delivery fee: ₱150. Working free-delivery threshold: ₱50,000. Store pickup is available at no fee. No courier is connected, so tracking numbers are typed by staff. Branches currently named: Quirino and Obrero, Davao del Sur. Street details were not supplied. Owner approval is still required.',
}

const DemoContext = createContext<{ state: DemoState; api: DemoApi; toasts: Toast[]; dismiss: (id: string) => void } | null>(null)

function placeSaleSection(current: DemoState['sectionDraft'], seeded: DemoState['sectionDraft']) {
  if (current.some((section) => section.key === 'salePromotions')) return current
  const sale = seeded.find((section) => section.key === 'salePromotions')
  if (!sale) return current
  const index = current.findIndex((section) => section.key === 'categories')
  const next = [...current]
  next.splice(index < 0 ? next.length : index + 1, 0, sale)
  return next
}

function ensureSalePromotions(state: DemoState): DemoState {
  if (state.sectionDraft.some((section) => section.key === 'salePromotions') && state.sectionPublished.some((section) => section.key === 'salePromotions')) return state
  const seed = createSeed()
  return {
    ...state,
    sectionDraft: placeSaleSection(state.sectionDraft, seed.sectionDraft),
    sectionPublished: placeSaleSection(state.sectionPublished, seed.sectionPublished),
  }
}

function ensureStoreBranches(state: DemoState): DemoState {
  const hasBranches = Array.isArray(state.settings?.branches) && state.settings.branches.length > 0
  const seedPages = createSeed().pages
  const pages = state.pages.map((page) => {
    if (page.body !== previousPages[page.slug]) return page
    const seeded = seedPages.find((item) => item.slug === page.slug)
    return seeded ? { ...page, body: seeded.body } : page
  })
  const pagesChanged = pages.some((page, index) => page.body !== state.pages[index]?.body)
  const addressIsPrevious = state.settings.address === previousAddress
  if (hasBranches && !pagesChanged && !addressIsPrevious) return state
  return {
    ...state,
    pages,
    settings: {
      ...state.settings,
      branches: hasBranches ? state.settings.branches : storeBranches,
      address: addressIsPrevious || !hasBranches ? storeAddressSummary : state.settings.address,
    },
  }
}

const unfinishedCopy = /demonstrat|\bdemo\b|prototype|placeholder|\bsample\b/i

function polishPublicCopy(state: DemoState): DemoState {
  const seed = createSeed()
  const sectionById = new Map(seed.sectionDraft.map((section) => [section.id, section]))
  const productById = new Map(seed.products.map((product) => [product.id, product]))
  const collectionById = new Map(seed.collections.map((collection) => [collection.id, collection]))
  const pageById = new Map(seed.pages.map((page) => [page.id, page]))
  const postById = new Map(seed.posts.map((post) => [post.id, post]))
  const feedbackById = new Map(seed.feedback.map((item) => [item.id, item]))
  const customerById = new Map(seed.customers.map((customer) => [customer.id, customer]))
  const userById = new Map(seed.users.map((user) => [user.id, user]))
  const polishSections = (sections: DemoState['sectionDraft']) => sections.map((section) => {
    const fresh = sectionById.get(section.id)
    if (!fresh) return section
    const stillNotes = section.key === 'feedback' && section.title === 'Customer feedback' && section.subtitle === 'Notes from customers.'
    const hideJournal = section.key === 'blog' && section.title === 'From the journal' && section.subtitle === 'From the store.'
    const title = unfinishedCopy.test(section.title) || stillNotes ? fresh.title : section.title
    const subtitle = unfinishedCopy.test(section.subtitle) || stillNotes ? fresh.subtitle : section.subtitle
    const visible = hideJournal ? false : section.visible
    return title === section.title && subtitle === section.subtitle && visible === section.visible ? section : { ...section, title, subtitle, visible }
  })
  return {
    ...state,
    products: state.products.map((product) => {
      const fresh = productById.get(product.id)
      if (!fresh) return product
      const copy = unfinishedCopy.test(product.description) || unfinishedCopy.test(product.seoDescription) || product.specs.some((spec) => unfinishedCopy.test(spec.value))
      const variants = product.variants.map((variant) => {
        const next = fresh.variants.find((item) => item.id === variant.id)
        return next && unfinishedCopy.test(variant.model) ? { ...variant, model: next.model } : variant
      })
      return copy ? { ...product, description: fresh.description, seoDescription: fresh.seoDescription, specs: fresh.specs, tags: fresh.tags, variants } : { ...product, variants }
    }),
    collections: state.collections.map((collection) => {
      const fresh = collectionById.get(collection.id)
      if (!fresh || (!unfinishedCopy.test(collection.description) && !unfinishedCopy.test(collection.seoDescription))) return collection
      return { ...collection, description: fresh.description, seoDescription: fresh.seoDescription }
    }),
    customers: state.customers.map((customer) => {
      const fresh = customerById.get(customer.id)
      if (!fresh) return { ...customer, name: customer.name.replace(/^Demo\s+/, '') }
      const notes = customer.notes.some((note) => unfinishedCopy.test(note.body)) ? fresh.notes : customer.notes
      const name = unfinishedCopy.test(customer.name) ? fresh.name : customer.name.replace(/^Demo\s+/, '')
      const address = unfinishedCopy.test(`${customer.address.line1} ${customer.address.name}`) ? fresh.address : customer.address
      return { ...customer, name, notes, address }
    }),
    users: state.users.map((user) => {
      const fresh = userById.get(user.id)
      if (!fresh) return { ...user, name: user.name.replace(/^Demo\s+/, '') }
      return unfinishedCopy.test(`${user.name} ${user.note}`) ? { ...user, name: fresh.name, note: fresh.note } : user
    }),
    pages: state.pages.map((page) => {
      const fresh = pageById.get(page.id)
      if (!fresh || (!unfinishedCopy.test(page.body) && !unfinishedCopy.test(page.seoDescription))) return page
      return { ...page, body: fresh.body, seoDescription: fresh.seoDescription }
    }),
    posts: state.posts.map((post) => {
      const fresh = postById.get(post.id)
      if (!fresh || (!unfinishedCopy.test(post.title) && !unfinishedCopy.test(post.excerpt) && !unfinishedCopy.test(post.body))) return post
      return { ...post, title: fresh.title, excerpt: fresh.excerpt, body: fresh.body }
    }),
    feedback: state.feedback.map((item) => {
      const fresh = feedbackById.get(item.id)
      return fresh && unfinishedCopy.test(item.body) ? { ...item, body: fresh.body } : item
    }),
    drafts: state.drafts.map((draft) => ({ ...draft, note: unfinishedCopy.test(draft.note) ? 'Wholesale request. Stock stays the same until fulfillment.' : draft.note })),
    abandoned: state.abandoned.map((item) => ({ ...item, customerLabel: item.customerLabel.replace(/^Demo\s+/, '') })),
    orders: state.orders.map((order) => ({
      ...order,
      items: order.items.map((item) => ({ ...item, variantLabel: item.variantLabel.replace(/\s+sample\b/i, '') })),
      fulfillments: order.fulfillments.map((fulfillment) => ({
        ...fulfillment,
        shipment: fulfillment.shipment ? { ...fulfillment.shipment, trackingNumber: fulfillment.shipment.trackingNumber.replace(/^DEMO-/, 'MG-') } : fulfillment.shipment,
      })),
      events: order.events.map((event) => ({ ...event, actor: event.actor === 'Demo Admin' ? 'Store admin' : event.actor })),
      payments: order.payments.map((payment) => ({ ...payment, note: unfinishedCopy.test(payment.note) ? 'Payment recorded.' : payment.note })),
    })),
    media: state.media.map((asset) => unfinishedCopy.test(`${asset.name} ${asset.alt}`) ? { ...asset, name: asset.name.replace(/placeholder/ig, '').replace(/[—-]\s*/g, '').trim() || 'Image', alt: asset.alt.replace(/placeholder illustration of /ig, '').replace(/placeholder /ig, '') || 'Image' } : asset),
    settings: {
      ...state.settings,
      bankInstructions: unfinishedCopy.test(state.settings.bankInstructions) ? seed.settings.bankInstructions : state.settings.bankInstructions,
      eWalletInstructions: unfinishedCopy.test(state.settings.eWalletInstructions) ? seed.settings.eWalletInstructions : state.settings.eWalletInstructions,
      cardManualNote: unfinishedCopy.test(state.settings.cardManualNote) ? seed.settings.cardManualNote : state.settings.cardManualNote,
      metaDescription: unfinishedCopy.test(state.settings.metaDescription) ? seed.settings.metaDescription : state.settings.metaDescription,
      paymentQr: state.settings.paymentQr ?? '',
      jntRates: state.settings.jntRates ?? seed.settings.jntRates,
      lbcRates: state.settings.lbcRates ?? seed.settings.lbcRates,
    },
    sectionDraft: polishSections(state.sectionDraft),
    sectionPublished: polishSections(state.sectionPublished),
  }
}

function ensureFeedbackPhotos(sections: DemoState['sectionDraft']): DemoState['sectionDraft'] {
  return sections.map((section) => {
    if (section.key !== 'feedback' || section.photos?.length) return section
    return { ...section, photos: [...customerPhotos] }
  })
}

function loadState(): DemoState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return polishPublicCopy(createEmptyState())
    const parsed = JSON.parse(raw) as DemoState
    if (!parsed.orders || !parsed.products || !parsed.sectionDraft) return polishPublicCopy(createEmptyState())
    parsed.cart = Array.isArray(parsed.cart) ? parsed.cart : []
    parsed.cartChannel = parsed.cartChannel === 'wholesale' ? 'wholesale' : 'online_store'
    parsed.checkoutReceipts = Array.isArray(parsed.checkoutReceipts) ? parsed.checkoutReceipts : []
    if (Array.isArray(parsed.collections)) {
      parsed.collections = parsed.collections.map((collection) => ({
        ...collection,
        image: collection.image || defaultCollectionCovers[collection.slug] || '',
        description: collection.slug === 'accessories' && collection.description === 'Cables, pencils, and cases once they are active.' ? 'Cables, pencils, and cases.' : collection.description,
      }))
    }
    const collectionRoutes: Record<string, string> = {
      nav_phones: '/collections/smartphones',
      nav_tablets: '/collections/tablets',
      nav_audio: '/collections/audio',
      nav_wear: '/collections/wearables',
    }
    parsed.navigation = parsed.navigation.map((item) => (collectionRoutes[item.id] && item.href.startsWith('#') ? { ...item, href: collectionRoutes[item.id] } : item))
    parsed.sectionDraft = ensureFeedbackPhotos(parsed.sectionDraft)
    parsed.sectionPublished = ensureFeedbackPhotos(parsed.sectionPublished)
    const withPromotions = ensureStoreBranches(ensureSalePromotions(parsed))
    const needsHero = (sections: DemoState['sectionDraft']) => {
      const slide = sections.find((section) => section.key === 'hero')?.slides[0]
      return !slide?.image || !slide.image.includes('hero-banner-full') || slide.title === 'Upgrade your everyday.'
    }
    const draftNeedsHero = needsHero(withPromotions.sectionDraft)
    const publishedNeedsHero = needsHero(withPromotions.sectionPublished)
    if (!draftNeedsHero && !publishedNeedsHero) return polishPublicCopy(withPromotions)
    const seed = createSeed()
    const draftHero = seed.sectionDraft.find((section) => section.key === 'hero')
    const publishedHero = seed.sectionPublished.find((section) => section.key === 'hero')
    if (!draftHero || !publishedHero) return polishPublicCopy(withPromotions)
    return polishPublicCopy({
      ...withPromotions,
      sectionDraft: draftNeedsHero ? withPromotions.sectionDraft.map((section) => (section.key === 'hero' ? draftHero : section)) : withPromotions.sectionDraft,
      sectionPublished: publishedNeedsHero ? withPromotions.sectionPublished.map((section) => (section.key === 'hero' ? publishedHero : section)) : withPromotions.sectionPublished,
    })
  } catch {
    return polishPublicCopy(createEmptyState())
  }
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const [state, setState] = useState<DemoState>(() => (isSupabaseConfigured() ? createEmptyState() : loadState()))
  const [hydrated, setHydrated] = useState(!isSupabaseConfigured())
  const [toasts, setToasts] = useState<Toast[]>([])
  const stateRef = useRef(state)
  stateRef.current = state
  const opsSyncTimer = useRef<number | null>(null)
  const siteSyncTimer = useRef<number | null>(null)
  const adminSyncAllowed = useRef(false)

  useEffect(() => {
    adminSyncAllowed.current = Boolean(isSupabaseConfigured() && auth.session && auth.isAdmin)
    if (!auth.session || !auth.isAdmin) {
      if (opsSyncTimer.current) window.clearTimeout(opsSyncTimer.current)
      if (siteSyncTimer.current) window.clearTimeout(siteSyncTimer.current)
      cancelPendingPersist()
    }
  }, [auth.session, auth.isAdmin])

  useEffect(() => {
    if (!isSupabaseConfigured() || auth.loading) return
    let active = true
    void loadStoreStateFromSupabase(Boolean(auth.session && auth.isAdmin))
      .then((remote) => {
        if (!active || !remote) return
        const hydrated = {
          ...remote,
          sectionDraft: ensureFeedbackPhotos(remote.sectionDraft),
          sectionPublished: ensureFeedbackPhotos(remote.sectionPublished),
        }
        setState(hydrated)
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated))
      })
      .catch(() => {
        if (active && !auth.session) setState(loadState())
      })
      .finally(() => {
        if (active) setHydrated(true)
      })
    return () => {
      active = false
    }
  }, [auth.loading, auth.session, auth.isAdmin])

  useEffect(() => {
    if (!hydrated) return
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state, hydrated])

  useEffect(() => {
    if (!isSupabaseConfigured() || !hydrated || auth.loading) return
    if (auth.session && auth.isAdmin) return
    const reload = () => {
      void loadStoreStateFromSupabase(false)
        .then((remote) => {
          if (!remote) return
          setState((current) => ({
            ...remote,
            sectionDraft: ensureFeedbackPhotos(remote.sectionDraft),
            sectionPublished: ensureFeedbackPhotos(remote.sectionPublished),
            cart: current.cart,
            cartChannel: current.cartChannel,
            checkoutReceipts: current.checkoutReceipts,
          }))
        })
        .catch(() => undefined)
    }
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [hydrated, auth.loading, auth.session, auth.isAdmin])

  const api = useMemo<DemoApi>(() => {
    const notify = (message: string, tone: 'ok' | 'error' = 'ok') => {
      const id = crypto.randomUUID()
      setToasts((current) => [...current, { id, message, tone }])
      window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4200)
    }
    const reportSyncError = (error: unknown, label: string) => {
      if (!adminSyncAllowed.current) return
      if (!shouldAnnounceSyncFailure(error)) return
      notify(`${label}: ${describeSupabaseError(error)}`, 'error')
    }
    const pushAdminOps = (next: DemoState) => {
      if (!isSupabaseConfigured() || !auth.session || !auth.isAdmin) return
      stateRef.current = next
      if (opsSyncTimer.current) window.clearTimeout(opsSyncTimer.current)
      opsSyncTimer.current = window.setTimeout(() => {
        if (!adminSyncAllowed.current) return
        void saveAdminOpsToSupabase(stateRef.current).catch((error) => reportSyncError(error, 'Could not sync orders'))
      }, 900)
    }
    const pushSiteExtras = (next: DemoState) => {
      if (!isSupabaseConfigured() || !auth.session || !auth.isAdmin) return
      stateRef.current = next
      if (siteSyncTimer.current) window.clearTimeout(siteSyncTimer.current)
      siteSyncTimer.current = window.setTimeout(() => {
        if (!adminSyncAllowed.current) return
        void saveSiteExtrasToSupabase(stateRef.current).catch((error) => reportSyncError(error, 'Could not sync content'))
      }, 900)
    }
    const apply = (mutator: (current: DemoState) => MutationResult) => {
      const result = mutator(stateRef.current)
      if (result.ok) {
        stateRef.current = result.state
        setState(result.state)
        if (result.message) notify(result.message, 'ok')
      } else {
        notify(result.message, 'error')
      }
      return result
    }
    const at = () => new Date().toISOString()
    const pushCatalog = (next: DemoState) => {
      if (!isSupabaseConfigured() || !auth.session || !auth.isAdmin) return
      void saveCatalogToSupabase(next).catch((error) => reportSyncError(error, 'Could not sync catalog'))
    }
    return {
      reset: () => {
        sessionStorage.removeItem(STORAGE_KEY)
        const fresh = createEmptyState()
        stateRef.current = fresh
        setState(fresh)
        if (isSupabaseConfigured() && auth.session && auth.isAdmin) {
          void saveStoreStateToSupabase(fresh)
        }
        notify('Store data reset.')
      },
      apply,
      notify,
      markPaid: (orderId) => {
        const result = apply((current) => markOrderPaid(current, orderId, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      partialPay: (orderId, amount) => {
        const result = apply((current) => recordPartialPayment(current, orderId, amount, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      refund: (orderId, amount) => {
        const result = apply((current) => recordRefund(current, orderId, amount, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      fulfill: (input) => {
        const result = apply((current) => createFulfillment(current, input))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      updateShipment: (fulfillmentId, patch) => {
        const result = apply((current) => updateShipment(current, fulfillmentId, patch, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      hold: (orderId, value) => {
        const result = apply((current) => setFulfillmentHold(current, orderId, value, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      cancel: (orderId, reason) => {
        const result = apply((current) => cancelOrder(current, orderId, reason, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      deleteOrder: (orderId) => {
        const result = apply((current) => deleteOrder(current, orderId, at()))
        if (result.ok && isSupabaseConfigured() && auth.session && auth.isAdmin) {
          void deleteOrderFromSupabase(orderId, result.state).catch((error) => reportSyncError(error, 'Could not delete order in the database'))
        }
        return result
      },
      complete: (orderId) => {
        const result = apply((current) => completeOrder(current, orderId, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      archive: (orderIds) => {
        const result = apply((current) => archiveOrders(current, orderIds, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      unarchive: (orderId) => {
        const result = apply((current) => unarchiveOrder(current, orderId, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      addNote: (orderId, body) => {
        const result = apply((current) => addOrderNote(current, orderId, body, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      saveProduct: (input, id) => {
        const result = apply((current) => saveProduct(current, input, id, at()))
        if (result.ok) pushCatalog(result.state)
        return result
      },
      deleteProduct: (productId) => {
        const result = apply((current) => deleteProduct(current, productId))
        if (result.ok) pushCatalog(result.state)
        return result
      },
      archiveProduct: (productId) => {
        const result = apply((current) => archiveProduct(current, productId))
        if (result.ok) pushCatalog(result.state)
        return result
      },
      adjustInventory: (input) => {
        const result = apply((current) => adjustInventory(current, { ...input, at: at() }))
        if (result.ok) {
          pushCatalog(result.state)
          pushAdminOps(result.state)
        }
        return result
      },
      saveCollection: (input) => {
        const result = apply((current) => saveCollection(current, input))
        if (result.ok) pushCatalog(result.state)
        return result
      },
      setSections: (sections) => apply((current) => replaceSectionDraft(current, sections)),
      publishSections: () => {
        const result = apply((current) => publishSections(current))
        if (result.ok && isSupabaseConfigured() && auth.session && auth.isAdmin) {
          void saveContentToSupabase(result.state).catch((error) => reportSyncError(error, 'Could not sync homepage'))
        }
        return result
      },
      discardSections: () => apply((current) => discardSectionDraft(current)),
      savePage: (page) => {
        const result = apply((current) => savePage(current, page))
        if (result.ok) pushSiteExtras(result.state)
        return result
      },
      savePost: (post) => {
        const result = apply((current) => savePost(current, post))
        if (result.ok) pushSiteExtras(result.state)
        return result
      },
      moderate: (id, status) => {
        const result = apply((current) => moderateFeedback(current, id, status))
        if (result.ok) pushSiteExtras(result.state)
        return result
      },
      convertDraft: (id) => {
        const result = apply((current) => convertDraft(current, id, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      saveDraft: (draft) => {
        const result = apply((current) => saveDraft(current, draft, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      setCartQuantity: (variantId, quantity, channel) => apply((current) => changeCart(current, variantId, quantity, channel)),
      placeCheckout: (request) => {
        const result = apply((current) => placeCheckout(current, request, at()))
        if (result.ok && isSupabaseConfigured()) {
          const placed = result.state.orders[0]
          if (placed) void pushPlacedOrder(placed).catch(() => undefined)
        }
        return result
      },
      placeWholesale: (draft) => {
        const result = apply((current) => {
          const saved = saveDraft(current, draft, at())
          if (!saved.ok) return saved
          return convertDraft(saved.state, draft.id, at())
        })
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      recordRecovery: (id, note) => {
        const result = apply((current) => recordRecovery(current, id, note, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      recoverAbandoned: (id) => {
        const result = apply((current) => recoverAbandoned(current, id, at()))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      setCustomerKind: (customerId, kind) => {
        const result = apply((current) => ({
          ok: true,
          message: kind === 'wholesale' ? 'Customer marked as wholesale.' : 'Customer marked as retail.',
          state: { ...current, customers: current.customers.map((customer) => (customer.id === customerId ? { ...customer, kind } : customer)) },
        }))
        if (result.ok) pushAdminOps(result.state)
        return result
      },
      addCustomerNote: (customerId, body) => {
        if (body.trim().length < 2) {
          notify('Write a note before saving.', 'error')
          return
        }
        const result = apply((current) => ({
          ok: true,
          message: 'Customer note saved.',
          state: {
            ...current,
            customers: current.customers.map((customer) =>
              customer.id === customerId
                ? { ...customer, notes: [...customer.notes, { id: crypto.randomUUID(), at: at(), body: body.trim() }] }
                : customer,
            ),
          },
        }))
        if (result.ok) pushAdminOps(result.state)
      },
      addUser: (name, email) => {
        if (name.trim().length < 2 || !email.includes('@')) {
          notify('Enter a name and email.', 'error')
          return
        }
        apply((current) => ({
          ok: true,
          message: 'User added.',
          state: {
            ...current,
            users: [
              ...current.users,
              { id: crypto.randomUUID(), name: name.trim(), email: email.trim(), role: 'customer', note: '' },
            ],
          },
        }))
      },
      saveSettings: (settings) => {
        const result = apply((current) => ({ ok: true, state: { ...current, settings }, message: 'Settings saved.' }))
        if (result.ok && isSupabaseConfigured() && auth.session && auth.isAdmin) {
          void saveSettingsToSupabase(result.state).catch((error) => reportSyncError(error, 'Could not sync settings'))
        }
        return result
      },
      saveNavigation: (navigation) => {
        const result = apply((current) => ({ ok: true, state: { ...current, navigation }, message: 'Navigation saved.' }))
        if (result.ok && isSupabaseConfigured() && auth.session && auth.isAdmin) {
          void saveContentToSupabase(result.state).catch((error) => reportSyncError(error, 'Could not sync navigation'))
        }
        return result
      },
      addMedia: (name) => {
        if (name.trim().length < 2) {
          notify('Name the image.', 'error')
          return
        }
        const tints = ['#0647b8', '#081f69', '#1c3d73', '#7ea4c4', '#d90917']
        const result = apply((current) => ({
          ok: true,
          message: 'Image added.',
          state: {
            ...current,
            media: [
              { id: crypto.randomUUID(), name: name.trim(), alt: name.trim(), kind: 'banner', tint: tints[current.media.length % tints.length] },
              ...current.media,
            ],
          },
        }))
        if (result.ok) pushSiteExtras(result.state)
      },
      saveView: (view) => {
        const result = apply((current) => ({ ok: true, state: { ...current, savedViews: [...current.savedViews.filter((item) => item.id !== view.id), view] }, message: 'View saved.' }))
        if (result.ok) pushSiteExtras(result.state)
        return result
      },
      deleteView: (id) => {
        const result = apply((current) => ({ ok: true, state: { ...current, savedViews: current.savedViews.filter((item) => item.id !== id) }, message: 'View removed.' }))
        if (result.ok) pushSiteExtras(result.state)
        return result
      },
    }
  }, [auth.isAdmin, auth.session])

  const dismiss = (id: string) => setToasts((current) => current.filter((toast) => toast.id !== id))

  if (!hydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas text-sm text-muted">
        Loading your store…
      </div>
    )
  }

  return (
    <DemoContext.Provider value={{ state, api, toasts, dismiss }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(100%-2rem,22rem)] flex-col gap-2" aria-live="polite">
        {toasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            onClick={() => dismiss(toast.id)}
            className={`pointer-events-auto rounded-md border px-3 py-2 text-left text-sm shadow-sm ${toast.tone === 'error' ? 'border-red-200 bg-white text-red-800' : 'border-line bg-white text-ink'}`}
          >
            {toast.message}
          </button>
        ))}
      </div>
    </DemoContext.Provider>
  )
}

export function useDemo() {
  const value = useContext(DemoContext)
  if (!value) throw new Error('useDemo must be used inside DemoProvider')
  return value
}
