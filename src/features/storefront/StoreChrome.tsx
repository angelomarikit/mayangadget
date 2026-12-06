import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { storeBranches } from '../../content/branches'
import { useDemo } from '../../demo/DemoProvider'
import { StoreSearch } from './StoreSearch'

export function StoreChrome({ children }: { children: ReactNode }) {
  const { state } = useDemo()
  const count = (state.cart ?? []).reduce((sum, line) => sum + line.quantity, 0)
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line bg-white">
        <div className="flex items-center gap-3 bg-gradient-to-r from-brand-soft via-white to-white px-3 py-3 sm:px-6 lg:px-8">
          <Link to="/"><img src="/brand/mayan-gadget-logo.png" alt="Mayan Gadget" className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" /></Link>
          <div className="ml-auto flex min-w-0 items-center justify-end gap-2">
            <StoreSearch align="end" />
            <Link to="/wholesale" className="hidden h-9 shrink-0 items-center rounded-full border border-line px-3 text-sm font-medium sm:inline-flex">Wholesale</Link>
            <Link to="/cart" className="inline-flex h-9 shrink-0 items-center rounded-full bg-brand px-3 text-sm font-medium text-white">Cart {count}</Link>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto bg-brand px-3 text-sm font-medium uppercase tracking-wide text-white sm:px-6 lg:px-8" aria-label="Store">
          <Link to="/" className="shrink-0 px-3 py-2.5 hover:bg-white/10">Home</Link>
          <Link to="/collections" className="shrink-0 px-3 py-2.5 hover:bg-white/10">Collections</Link>
          {state.navigation.filter((item) => item.menu === 'header' && item.visible).map((item) => (
            <Link key={item.id} to={item.href} className="shrink-0 px-3 py-2.5 hover:bg-white/10">{item.label}</Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="bg-brand-dark px-4 py-10 text-white lg:px-8">
        <p className="text-sm font-semibold">Branches</p>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {storeBranches.map((branch) => (
            <li key={branch.id}>
              <p className="text-sm font-medium">{branch.name}</p>
              <p className="text-sm text-white/75">{branch.address}</p>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  )
}
