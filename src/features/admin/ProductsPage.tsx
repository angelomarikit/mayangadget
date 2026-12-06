import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ProductThumb } from '../../components/admin/ProductThumb'
import { ProductBadge } from '../../components/admin/status'
import { Button, Dialog, Empty, PageHeader, Tabs, controlClass } from '../../components/admin/ui'
import { formatMoney, productUsedOnOrder } from '../../domain/commerce'
import type { ProductStatus } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'

export function ProductsPage() {
  const { state, api } = useDemo()
  const [tab, setTab] = useState<'all' | ProductStatus>('all')
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null)
  const rows = useMemo(() => state.products.filter((product) => {
    if (tab !== 'all' && product.status !== tab) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return product.title.toLowerCase().includes(q) || product.variants.some((variant) => variant.sku.toLowerCase().includes(q))
  }), [state.products, tab, search])

  const targetProduct = deleteTarget ? state.products.find((item) => item.id === deleteTarget.id) : undefined
  const deleteBlockedByOrder = deleteTarget ? productUsedOnOrder(state, deleteTarget.id) : false

  return (
    <div>
      <PageHeader title="Products" description="Draft, active, and archived listings. Archived products stay available to historical orders." actions={<Link to="/admin/products/new" className="inline-flex h-9 items-center rounded-md bg-brand px-3 text-sm font-medium text-white">Add product</Link>} />
      <Tabs value={tab} onChange={(id) => setTab(id as typeof tab)} tabs={['all', 'active', 'draft', 'archived'].map((id) => ({ id, label: id[0].toUpperCase() + id.slice(1), count: state.products.filter((product) => id === 'all' || product.status === id).length }))} />
      <input className={`${controlClass()} mt-3 max-w-sm`} placeholder="Search title or SKU" aria-label="Search products" value={search} onChange={(event) => setSearch(event.target.value)} />
      {rows.length === 0 ? <div className="mt-4"><Empty title="No products" body="Try another status or add a product." /></div> : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Product</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Inventory</th>
                <th className="px-3 py-2 font-medium">Price</th>
                <th className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((product) => {
                const stock = product.variants.reduce((sum, variant) => sum + variant.stockQty, 0)
                const prices = product.variants.map((variant) => variant.priceCentavos).filter((amount) => amount >= 0)
                const price = prices.length ? Math.min(...prices) : 0
                return (
                  <tr key={product.id} className="border-t border-line">
                    <td className="px-3 py-2">
                      <Link to={`/admin/products/${product.id}`} className="flex items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-canvas">
                          <ProductThumb product={product} />
                        </span>
                        <span>
                          <span className="font-medium text-brand">{product.title}</span>
                          <span className="block text-xs text-muted">{product.brand} · {product.variants.length} variant{product.variants.length === 1 ? '' : 's'}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-2"><ProductBadge status={product.status} /></td>
                    <td className="px-3 py-2">{stock} in stock</td>
                    <td className="px-3 py-2">{formatMoney(price)}</td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteTarget({ id: product.id, title: product.title })}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Compare-at prices are omitted until the store supplies a genuine reference. Cost is visible only inside the editor. Products on past orders cannot be deleted—archive them instead.</p>
      {deleteTarget ? (
        <Dialog title={deleteBlockedByOrder ? 'Cannot delete this product' : 'Delete product'} onClose={() => setDeleteTarget(null)}>
          {deleteBlockedByOrder ? (
            <p className="text-sm">
              <span className="font-medium text-ink">“{deleteTarget.title}”</span> is on at least one order, so it cannot be permanently deleted. Archive it to remove it from the live store while keeping order history intact.
            </p>
          ) : (
            <p className="text-sm">
              Delete <span className="font-medium text-ink">“{deleteTarget.title}”</span>? This removes it from the catalog and the live store. This cannot be undone.
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            {deleteBlockedByOrder ? (
              <Button
                type="button"
                variant="primary"
                disabled={targetProduct?.status === 'archived'}
                onClick={() => {
                  const result = api.archiveProduct(deleteTarget.id)
                  if (result.ok) setDeleteTarget(null)
                }}
              >
                {targetProduct?.status === 'archived' ? 'Already archived' : 'Archive product'}
              </Button>
            ) : (
              <Button
                type="button"
                variant="danger"
                onClick={() => {
                  const result = api.deleteProduct(deleteTarget.id)
                  if (result.ok) setDeleteTarget(null)
                }}
              >
                Delete product
              </Button>
            )}
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}