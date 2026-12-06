import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { customerName, formatDateTime } from '../../domain/commerce'
import { attentionOrders, lowStock } from '../../domain/metrics'
import { useAuth } from '../../auth/AuthProvider'
import { useDemo } from '../../demo/DemoProvider'
import { paths } from '../../lib/paths'

interface Item {
  label: string
  to: string
  end?: boolean
  proposed?: boolean
}

const groups: { label: string; items: Item[] }[] = [
  { label: 'Home', items: [{ label: 'Overview', to: '/admin', end: true }] },
  {
    label: 'Orders',
    items: [
      { label: 'All orders', to: '/admin/orders', end: true },
      { label: 'Draft orders', to: '/admin/orders/drafts' },
      { label: 'Wholesale', to: '/admin/orders/wholesale' },
      { label: 'Fulfillment', to: '/admin/fulfillment' },
      { label: 'Abandoned checkouts', to: '/admin/orders/abandoned' },
    ],
  },
  {
    label: 'Products',
    items: [
      { label: 'All products', to: '/admin/products', end: true },
      { label: 'Collections', to: '/admin/collections' },
      { label: 'Inventory', to: '/admin/inventory' },
    ],
  },
  {
    label: 'Customers',
    items: [
      { label: 'All customers', to: '/admin/customers', end: true },
      { label: 'Customer profiles', to: '/admin/customers', end: true },
      { label: 'Customer order history', to: '/admin/customers/history' },
    ],
  },
  {
    label: 'Content',
    items: [
      { label: 'Media library', to: '/admin/content/media' },
      { label: 'Website content', to: '/admin/content' },
      { label: 'Blog posts', to: '/admin/blog' },
    ],
  },
  {
    label: 'Analytics',
    items: [
      { label: 'Sales overview', to: '/admin/analytics/sales' },
      { label: 'Order reports', to: '/admin/analytics/orders' },
      { label: 'Product performance', to: '/admin/analytics/products' },
      { label: 'Sales reports', to: '/admin/analytics/reports' },
    ],
  },
  { label: 'Feedback', items: [{ label: 'All feedback', to: '/admin/feedback' }] },
  {
    label: 'Online store',
    items: [
      { label: 'Homepage editor', to: '/admin/online-store' },
      { label: 'Pages', to: '/admin/online-store/pages' },
      { label: 'Blog posts', to: '/admin/online-store/blog' },
      { label: 'Navigation', to: '/admin/online-store/navigation' },
      { label: 'Store preferences', to: '/admin/online-store/preferences' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'General', to: '/admin/settings', end: true },
      { label: 'Users and permissions', to: '/admin/settings/users' },
      { label: 'Payments', to: '/admin/settings/payments' },
      { label: 'Shipping and delivery', to: '/admin/settings/shipping' },
      { label: 'Store policies', to: '/admin/settings/policies' },
    ],
  },
]

function linkClass(active: boolean) {
  return `flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm ${active ? 'bg-brand-soft font-semibold text-brand-dark' : 'text-ink hover:bg-canvas'}`
}

export function AdminShell() {
  const auth = useAuth()
  const { state, api } = useDemo()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const searchRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setOpen(false)
    setSearchOpen(false)
    setNotesOpen(false)
    setProfileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        event.preventDefault()
        document.getElementById('admin-search')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 1) return []
    const orders = state.orders
      .filter((order) => order.number.toLowerCase().includes(q) || customerName(state, order.customerId).toLowerCase().includes(q))
      .slice(0, 5)
      .map((order) => ({ label: order.number, detail: customerName(state, order.customerId), to: `/admin/orders/${order.id}` }))
    const products = state.products
      .filter((product) => product.title.toLowerCase().includes(q) || product.variants.some((variant) => variant.sku.toLowerCase().includes(q)))
      .slice(0, 5)
      .map((product) => ({ label: product.title, detail: 'Product', to: `/admin/products/${product.id}` }))
    const customers = state.customers
      .filter((customer) => customer.name.toLowerCase().includes(q) || customer.email.toLowerCase().includes(q))
      .slice(0, 4)
      .map((customer) => ({ label: customer.name, detail: customer.email, to: `/admin/customers/${customer.id}` }))
    const pages = state.pages
      .filter((page) => page.title.toLowerCase().includes(q))
      .slice(0, 3)
      .map((page) => ({ label: page.title, detail: 'Page', to: `/admin/online-store/pages/${page.id}` }))
    return [...orders, ...products, ...customers, ...pages]
  }, [query, state])

  const alerts = [
    ...attentionOrders(state).slice(0, 6).map((order) => ({
      id: order.id,
      title: `${order.number} needs attention`,
      detail: `${order.paymentStatus.replaceAll('_', ' ')} · ${order.fulfillmentStatus.replaceAll('_', ' ')}`,
      to: `/admin/orders/${order.id}`,
    })),
    ...lowStock(state).slice(0, 4).map(({ product, variant }) => ({
      id: variant.id,
      title: `${variant.sku} is low`,
      detail: `${product.title} · ${variant.stockQty} on hand`,
      to: '/admin/inventory',
    })),
  ]

  const crumbs = crumbsFor(location.pathname, state)

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[80] focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      {open ? <button className="fixed inset-0 z-30 bg-ink/40 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-white transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-2 border-b border-line px-3 py-3">
          <img src="/brand/mayan-gadget-logo.png" alt="Mayan Gadget" className="h-11 w-11 object-contain" />
          <div>
            <p className="text-sm font-semibold leading-tight">Mayan Gadget</p>
            <p className="text-xs text-muted">Administration</p>
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="Admin">
          {groups.map((group) => {
            const hidden = collapsed[group.label]
            return (
              <div key={group.label} className="mb-2">
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-2 py-2 text-base font-bold uppercase tracking-wide text-black"
                  aria-expanded={!hidden}
                  onClick={() => setCollapsed((current) => ({ ...current, [group.label]: !current[group.label] }))}
                >
                  {group.label}
                  <span aria-hidden="true">{hidden ? '+' : '–'}</span>
                </button>
                {hidden ? null : (
                  <div className="grid gap-0.5">
                    {group.items.map((item) => (
                      <NavLink key={`${item.label}-${item.to}`} to={item.to} end={item.end} className={({ isActive }) => linkClass(isActive)}>
                        <span>{item.label}</span>
                        {item.proposed ? <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">Proposed</span> : null}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print z-20 flex h-14 items-center gap-2 border-b border-line bg-white px-3">
          <button type="button" className="grid h-9 w-9 place-items-center rounded-md border border-line lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            ☰
          </button>
          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-sm text-muted md:flex">
            {crumbs.map((crumb, index) => (
              <span key={crumb.label} className="truncate">
                {index > 0 ? <span className="px-1">/</span> : null}
                {crumb.to ? (
                  <button type="button" className="hover:text-brand" onClick={() => navigate(crumb.to!)}>
                    {crumb.label}
                  </button>
                ) : (
                  <span className="text-ink">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
          <div ref={searchRef} className="relative mx-auto w-full max-w-md">
            <label className="sr-only" htmlFor="admin-search">
              Search orders, products, and customers
            </label>
            <input
              id="admin-search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setSearchOpen(true)
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search orders, products, customers"
              className="h-9 w-full rounded-md border border-line bg-canvas px-3 text-sm"
            />
            {searchOpen && query.trim() ? (
              <div className="absolute left-0 right-0 top-10 z-30 overflow-hidden rounded-md border border-line bg-white shadow-lg">
                {results.length === 0 ? <p className="px-3 py-3 text-sm text-muted">No records match.</p> : null}
                {results.map((result) => (
                  <button
                    key={result.to + result.label}
                    type="button"
                    className="block w-full px-3 py-2 text-left hover:bg-canvas"
                    onClick={() => {
                      navigate(result.to)
                      setQuery('')
                    }}
                  >
                    <span className="block text-sm font-medium">{result.label}</span>
                    <span className="block text-xs text-muted">{result.detail}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <a href={paths.home} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-md border border-line px-2.5 text-sm hover:bg-canvas">
            <span className="hidden sm:inline">View online store</span>
            <span className="sm:hidden">Store</span>
          </a>
          <div className="relative">
            <button type="button" className="grid h-9 w-9 place-items-center rounded-md border border-line" aria-label="Notifications" aria-expanded={notesOpen} onClick={() => { setNotesOpen((value) => !value); setProfileOpen(false) }}>
              {alerts.length}
            </button>
            {notesOpen ? (
              <div className="absolute right-0 top-11 z-30 w-80 rounded-md border border-line bg-white p-2 shadow-lg">
                <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted">Needs attention</p>
                {alerts.length === 0 ? <p className="px-2 py-3 text-sm text-muted">Nothing is waiting.</p> : null}
                {alerts.map((alert) => (
                  <button key={alert.id} type="button" className="block w-full rounded px-2 py-2 text-left hover:bg-canvas" onClick={() => navigate(alert.to)}>
                    <span className="block text-sm">{alert.title}</span>
                    <span className="block text-xs text-muted">{alert.detail}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="relative">
            <button type="button" className="flex h-9 items-center gap-2 rounded-md border border-line px-2" aria-expanded={profileOpen} onClick={() => { setProfileOpen((value) => !value); setNotesOpen(false) }}>
              <span className="grid h-6 w-6 place-items-center rounded-full bg-brand text-[10px] font-semibold text-white">MG</span>
              <span className="hidden text-sm sm:inline">Store admin</span>
            </button>
            {profileOpen ? (
              <div className="absolute right-0 top-11 z-30 w-64 rounded-md border border-line bg-white p-2 shadow-lg">
                <p className="px-2 py-1 text-sm font-medium">Store admin</p>
                <p className="px-2 text-xs text-muted">
                  Administrator
                  {auth.user?.email ? ` · ${auth.user.email}` : ''}
                </p>
                {auth.configured ? (
                  <button
                    type="button"
                    className="mt-2 block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-canvas"
                    onClick={() => {
                      void auth.signOut().then(() => navigate(paths.adminLogin))
                    }}
                  >
                    Sign out
                  </button>
                ) : null}
                <button type="button" className="mt-2 block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-canvas" onClick={() => api.reset()}>
                  Reset store data
                </button>
                <button type="button" className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-canvas" onClick={() => setProfileOpen(false)}>
                  Close
                </button>
              </div>
            ) : null}
          </div>
        </header>
        <main id="main" className="min-h-0 flex-1 overflow-auto px-4 py-4 lg:px-6">
          <Outlet />
        </main>
        <p className="sr-only">Session activity {formatDateTime(state.settings.timezone ? '2026-12-06T04:00:00.000Z' : '2026-12-06T04:00:00.000Z')}</p>
      </div>
    </div>
  )
}

function crumbsFor(pathname: string, state: ReturnType<typeof useDemo>['state']) {
  const bits = pathname.split('/').filter(Boolean)
  const crumbs: { label: string; to?: string }[] = [{ label: 'Admin', to: '/admin' }]
  if (bits.length <= 1) {
    crumbs.push({ label: 'Overview' })
    return crumbs
  }
  const map: Record<string, string> = {
    orders: 'Orders',
    drafts: 'Draft orders',
    abandoned: 'Abandoned checkouts',
    fulfillment: 'Fulfillment',
    products: 'Products',
    new: 'New',
    collections: 'Collections',
    inventory: 'Inventory',
    customers: 'Customers',
    history: 'Order history',
    content: 'Content',
    media: 'Media library',
    blog: 'Blog posts',
    analytics: 'Analytics',
    sales: 'Sales overview',
    reports: 'Sales reports',
    feedback: 'Feedback',
    'online-store': 'Online store',
    pages: 'Pages',
    navigation: 'Navigation',
    preferences: 'Preferences',
    settings: 'Settings',
    users: 'Users and permissions',
    payments: 'Payments',
    shipping: 'Shipping and delivery',
    policies: 'Store policies',
  }
  let path = ''
  bits.slice(1).forEach((bit, index) => {
    path += `/${bit}`
    const order = state.orders.find((item) => item.id === bit)
    const product = state.products.find((item) => item.id === bit)
    const customer = state.customers.find((item) => item.id === bit)
    const page = state.pages.find((item) => item.id === bit)
    const post = state.posts.find((item) => item.id === bit)
    const collection = state.collections.find((item) => item.id === bit)
    const label = order?.number ?? product?.title ?? customer?.name ?? page?.title ?? post?.title ?? collection?.title ?? map[bit] ?? bit
    const last = index === bits.length - 2
    crumbs.push(last ? { label } : { label, to: `/admin${path}` })
  })
  return crumbs
}
