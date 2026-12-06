export const paths = {
  home: '/',
  collections: '/collections',
  collection: (slug: string) => `/collections/${slug}`,
  product: (slug: string) => `/products/${slug}`,
  cart: '/cart',
  checkout: '/checkout',
  wholesale: '/wholesale',
  page: (slug: string) => `/pages/${slug}`,
  adminLogin: '/admin/login',
  admin: '/admin',
} as const