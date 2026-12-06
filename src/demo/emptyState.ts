import type { DemoState } from '../domain/types'
import { storeAddressSummary, storeBranches } from '../content/branches'
import { customerPhotos } from '../content/customerPhotos'
import { defaultJntRates, defaultLbcRates } from '../domain/shipping'

const heroSlides = [
  { eyebrow: '', title: '', subtitle: '', buttonLabel: 'Shop Now', buttonHref: '/collections', image: '/brand/hero-banner-full.png', tint: '#081f69' },
]

function homepageSections(): DemoState['sectionDraft'] {
  return [
    { id: 'sec_announcement', key: 'announcement', visible: true, title: 'Announcement', subtitle: 'Nationwide delivery across the Philippines', buttonLabel: '', buttonHref: '', tint: '#081f69', productIds: [], collectionIds: [], slides: [] },
    { id: 'sec_header', key: 'header', visible: true, title: 'MAYAN GADGET', subtitle: 'Original · Trusted · Affordable', buttonLabel: 'Search', buttonHref: '#featured-products', tint: '#ffffff', productIds: [], collectionIds: [], slides: [] },
    { id: 'sec_hero', key: 'hero', visible: true, title: 'Hero', subtitle: '', buttonLabel: '', buttonHref: '', tint: '#1c3d73', productIds: [], collectionIds: [], slides: heroSlides },
    { id: 'sec_categories', key: 'categories', visible: true, title: 'Shop by category', subtitle: 'Phones, tablets, laptops, wearables, audio, and accessories.', buttonLabel: '', buttonHref: '', tint: '#0647b8', productIds: [], collectionIds: [], slides: [] },
    { id: 'sec_sales', key: 'salePromotions', visible: true, title: 'Sale promotions', subtitle: 'Posters supplied by the store. A poster’s price belongs to that poster.', buttonLabel: '', buttonHref: '', tint: '#0647b8', productIds: [], collectionIds: [], slides: [], promotions: [
      { id: 'promo_opening', title: 'Grand opening, Digos branch', image: '/promotions/grand-opening.webp', href: '', visible: true },
      { id: 'promo_xr', title: 'iPhone XR promotion', image: '/promotions/iphone-xr.webp', href: '', visible: true },
      { id: 'promo_11', title: 'iPhone 11 promotion', image: '/promotions/iphone-11.webp', href: '', visible: true },
      { id: 'promo_12', title: 'iPhone 12 promotion', image: '/promotions/iphone-12.webp', href: '', visible: true },
      { id: 'promo_13', title: 'iPhone 13 promotion', image: '/promotions/iphone-13.webp', href: '', visible: true },
      { id: 'promo_12pm', title: 'iPhone 12 Pro Max promotion', image: '/promotions/iphone-12-pro-max.webp', href: '', visible: true },
      { id: 'promo_11pro', title: 'iPhone 11 Pro promotion', image: '/promotions/iphone-11-pro.webp', href: '', visible: true },
      { id: 'promo_12pro', title: 'iPhone 12 Pro promotion', image: '/promotions/iphone-12-pro.webp', href: '', visible: true },
    ] },
    { id: 'sec_collections', key: 'featuredCollections', visible: true, title: 'Featured collections', subtitle: 'Manual collections from the catalog.', buttonLabel: 'Browse', buttonHref: '#featured-products', tint: '#0647b8', productIds: [], collectionIds: ['col_phones', 'col_tablets', 'col_computers', 'col_audio'], slides: [] },
    { id: 'sec_featured', key: 'featuredProducts', visible: true, title: 'Featured products', subtitle: 'Add products in the admin catalog to show them here.', buttonLabel: 'View all', buttonHref: '#latest-arrivals', tint: '#1c3d73', productIds: [], collectionIds: [], slides: [] },
    { id: 'sec_promo', key: 'promo', visible: true, title: 'Delivery across the Philippines', subtitle: 'Free delivery from ₱50,000. Store pickup is available at our branches.', buttonLabel: 'Read shipping notes', buttonHref: '#store-footer', tint: '#081f69', productIds: [], collectionIds: [], slides: [] },
    { id: 'sec_arrivals', key: 'latestArrivals', visible: true, title: 'Latest arrivals', subtitle: 'New listings appear here after you publish products.', buttonLabel: '', buttonHref: '', tint: '#7ea4c4', productIds: [], collectionIds: [], slides: [] },
    { id: 'sec_feedback', key: 'feedback', visible: true, title: 'Happy customers', subtitle: 'Be one of the happy customers of Mayan Gadget.', buttonLabel: '', buttonHref: '', tint: '#0647b8', productIds: [], collectionIds: [], slides: [], photos: [...customerPhotos] },
    { id: 'sec_blog', key: 'blog', visible: false, title: 'From the journal', subtitle: 'From the store.', buttonLabel: 'Read', buttonHref: '#journal', tint: '#162033', productIds: [], collectionIds: [], slides: [] },
    { id: 'sec_footer', key: 'footer', visible: true, title: 'Mayan Gadget', subtitle: 'Mhayan Cellphone and Accessories Store. Original · Trusted · Affordable.', buttonLabel: '', buttonHref: '', tint: '#081f69', productIds: [], collectionIds: [], slides: [] },
  ]
}

/** Live store starting point: structure without sample orders, customers, or catalog filler. */
export function createEmptyState(): DemoState {
  const sections = homepageSections()
  return {
    products: [],
    collections: [
      { id: 'col_phones', title: 'Smartphones', description: 'Phones you publish in the catalog.', slug: 'smartphones', image: '/images/collections/smartphones.webp', tint: '#1c3d73', published: true, productIds: [], seoTitle: 'Smartphones', seoDescription: 'Smartphones at Mayan Gadget.' },
      { id: 'col_tablets', title: 'Tablets', description: 'Tablets you publish in the catalog.', slug: 'tablets', image: '/images/collections/tablets.webp', tint: '#4b5563', published: true, productIds: [], seoTitle: 'Tablets', seoDescription: 'Tablets at Mayan Gadget.' },
      { id: 'col_computers', title: 'Laptops', description: 'Laptops you publish in the catalog.', slug: 'laptops', image: '/images/collections/laptops.webp', tint: '#7ea4c4', published: true, productIds: [], seoTitle: 'Laptops', seoDescription: 'Laptops at Mayan Gadget.' },
      { id: 'col_wearables', title: 'Wearables', description: 'Wearables you publish in the catalog.', slug: 'wearables', image: '/images/collections/wearables.webp', tint: '#111827', published: true, productIds: [], seoTitle: 'Wearables', seoDescription: 'Wearables at Mayan Gadget.' },
      { id: 'col_audio', title: 'Audio', description: 'Audio you publish in the catalog.', slug: 'audio', image: '/images/collections/audio.webp', tint: '#e5e7eb', published: true, productIds: [], seoTitle: 'Audio', seoDescription: 'Audio at Mayan Gadget.' },
      { id: 'col_accessories', title: 'Accessories', description: 'Accessories you publish in the catalog.', slug: 'accessories', image: '/images/collections/accessories.webp', tint: '#f8fafc', published: true, productIds: [], seoTitle: 'Accessories', seoDescription: 'Accessories at Mayan Gadget.' },
    ],
    customers: [
      {
        id: 'cus_retail',
        name: 'Online customer',
        email: '',
        phone: '',
        kind: 'retail',
        registeredAt: '2026-01-01T00:00:00.000Z',
        notes: [],
        address: { name: '', email: '', phone: '', line1: '', city: '', region: '', postal: '' },
      },
      {
        id: 'cus_wholesale',
        name: 'Wholesale account',
        email: '',
        phone: '',
        kind: 'wholesale',
        registeredAt: '2026-01-01T00:00:00.000Z',
        notes: [],
        address: { name: '', email: '', phone: '', line1: '', city: '', region: '', postal: '' },
      },
    ],
    orders: [],
    cart: [],
    cartChannel: 'online_store',
    checkoutReceipts: [],
    drafts: [],
    abandoned: [],
    pages: [
      { id: 'page_about', slug: 'about', title: 'About Us', body: 'MAYAN GADGET is the trade name of Mhayan Cellphone and Accessories Store.', status: 'draft', seoTitle: 'About Us', seoDescription: 'About Mayan Gadget.', policy: false },
      { id: 'page_contact', slug: 'contact', title: 'Contact Us', body: 'Contact details are managed in admin settings.', status: 'draft', seoTitle: 'Contact', seoDescription: 'Contact Mayan Gadget.', policy: false },
      { id: 'page_faq', slug: 'faq', title: 'Frequently Asked Questions', body: '', status: 'draft', seoTitle: 'FAQ', seoDescription: 'FAQ', policy: false },
      { id: 'page_privacy', slug: 'privacy', title: 'Privacy Policy', body: '', status: 'draft', seoTitle: 'Privacy', seoDescription: 'Privacy', policy: true },
      { id: 'page_terms', slug: 'terms', title: 'Terms and Conditions', body: '', status: 'draft', seoTitle: 'Terms', seoDescription: 'Terms', policy: true },
      { id: 'page_shipping', slug: 'shipping-policy', title: 'Shipping Policy', body: '', status: 'draft', seoTitle: 'Shipping', seoDescription: 'Shipping', policy: true },
      { id: 'page_returns', slug: 'returns', title: 'Return and Refund Policy', body: '', status: 'draft', seoTitle: 'Returns', seoDescription: 'Returns', policy: true },
    ],
    posts: [],
    feedback: [],
    sectionDraft: sections,
    sectionPublished: structuredClone(sections),
    navigation: [
      { id: 'nav_phones', menu: 'header', label: 'Smartphones', href: '/collections/smartphones', visible: true },
      { id: 'nav_wholesale', menu: 'header', label: 'Wholesale', href: '/wholesale', visible: true },
      { id: 'nav_tablets', menu: 'header', label: 'Tablets', href: '/collections/tablets', visible: true },
      { id: 'nav_audio', menu: 'header', label: 'Audio', href: '/collections/audio', visible: true },
      { id: 'nav_wear', menu: 'header', label: 'Wearables', href: '/collections/wearables', visible: true },
      { id: 'nav_about', menu: 'footer', label: 'About', href: '#pages-about', visible: true },
      { id: 'nav_contact', menu: 'footer', label: 'Contact', href: '#pages-contact', visible: true },
      { id: 'nav_faq', menu: 'footer', label: 'FAQ', href: '#pages-faq', visible: true },
    ],
    media: [{ id: 'med_logo', name: 'Mayan Gadget logo', alt: 'Mayan Gadget', kind: 'logo', tint: '#0647b8' }],
    movements: [],
    settings: {
      legalName: 'Mhayan Cellphone and Accessories Store',
      tradeName: 'MAYAN GADGET',
      email: '',
      phone: '',
      address: storeAddressSummary,
      branches: storeBranches,
      timezone: 'Asia/Manila',
      currency: 'PHP',
      codEnabled: true,
      bankInstructions: 'The store will confirm the bank account with your order.',
      eWalletInstructions: 'The store will send the e-wallet details with your order.',
      cardManualNote: 'Pay at the store. Do not enter card numbers here.',
      paymentQr: '',
      standardDeliveryFeeCentavos: 15000,
      freeDeliveryThresholdCentavos: 5000000,
      jntRates: defaultJntRates,
      lbcRates: defaultLbcRates,
      pickupEnabled: true,
      pickupNote: 'Pickup instructions wait for the owner’s store hours.',
      homepageTitle: 'Mayan Gadget',
      metaDescription: 'Apple phones, tablets, and accessories from Mayan Gadget.',
      stockPolicy: 'on_fulfillment',
      placeholderProductPhotos: true,
    },
    users: [],
    savedViews: [],
  }
}