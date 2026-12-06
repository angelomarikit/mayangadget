import { useState } from 'react'
import { Link } from 'react-router-dom'

export interface StoreNavLink {
  id: string
  label: string
  href: string
  /** Use React Router when true and not in preview */
  internal?: boolean
}

export function StoreNav({
  links,
  preview = false,
  onItemClick,
}: {
  links: StoreNavLink[]
  preview?: boolean
  onItemClick?: () => void
}) {
  const [open, setOpen] = useState(false)

  const close = () => setOpen(false)

  const itemClass = 'block w-full px-4 py-3 text-left text-sm font-medium uppercase tracking-wide hover:bg-white/10'
  const rowClass = 'shrink-0 px-3 py-2.5 hover:bg-white/10'

  const renderLink = (link: StoreNavLink, className: string, onClick?: () => void) => {
    const useRouter = link.internal && !preview && link.href.startsWith('/')
    if (useRouter) {
      return (
        <Link key={link.id} to={link.href} className={className} onClick={onClick}>
          {link.label}
        </Link>
      )
    }
    return (
      <a key={link.id} href={link.href} className={className} onClick={onClick}>
        {link.label}
      </a>
    )
  }

  if (links.length === 0) return null

  return (
    <nav className="bg-brand text-white" aria-label="Store">
      <div className="flex items-center justify-between px-3 py-2 md:hidden">
        <span className="text-xs font-semibold uppercase tracking-wide text-white/90">Browse</span>
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
          aria-expanded={open}
          aria-controls="store-mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={(event) => {
            event.stopPropagation()
            setOpen((value) => !value)
          }}
        >
          {open ? (
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
              <path fill="currentColor" d="M6.4 5.6 12 11.2l5.6-5.6 1.4 1.4L13.4 12.6l5.6 5.6-1.4 1.4-5.6-5.6-5.6 5.6-1.4-1.4 5.6-5.6-5.6-5.6 1.4-1.4Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
              <path fill="currentColor" d="M4 7h16v2H4V7Zm0 5h16v2H4v-2Zm0 5h16v2H4v-2Z" />
            </svg>
          )}
        </button>
      </div>
      {open ? (
        <div id="store-mobile-menu" className="border-t border-white/15 pb-2 md:hidden" onClick={(event) => event.stopPropagation()}>
          {links.map((link) =>
            renderLink(link, itemClass, () => {
              close()
              onItemClick?.()
            }),
          )}
        </div>
      ) : null}
      <div className="hidden gap-1 overflow-x-auto px-3 sm:px-6 md:flex lg:px-8">
        {links.map((link) => renderLink(link, rowClass))}
      </div>
    </nav>
  )
}