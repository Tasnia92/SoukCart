import { useCallback, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MoreVertical, Printer } from 'lucide-react'
import { Badge, Button, Card, DropdownMenu, Label } from '@/components/ui'
import { CancelOrderModal } from '@/components/CancelOrderModal'
import { PrintInvoiceModal, type InvoiceOrder } from '@/components/Invoice'
import { api } from '@/services/api'
import { money, cn, statusLabel, canCancelStatus, needsPaymentRetry } from '@/lib/utils'
import { usePoll } from '@/lib/poll'

const filters = ['All', 'Pending', 'Shipped', 'Delivered', 'Cancelled'] as const

function statusTone(status: string) {
  if (status === 'cancelled' || status === 'supplier_cancelled' || status === 'refunded') return 'bg-danger-soft text-danger-ink'
  if (status === 'delivered') return 'bg-success-soft text-success'
  if (status === 'out_for_delivery' || status === 'shipped' || status === 'delivery_initiated') return 'bg-info-soft text-info'
  if (status === 'placed' || status === 'supplier_approved' || status === 'awaiting_payment') return 'bg-warning-soft text-warning'
  return ''
}

function payBadges(o: any) {
  const bits: string[] = []
  if (o.paymentStatus === 'failed') bits.push('Payment failed — retry')
  if (o.deliveryFeePaid) bits.push(`Delivery ${money(o.deliveryFee ?? 120)} paid`)
  if (o.productAmountPaid) bits.push('Products paid')
  else if (o.paymentMethod === 'cod' && o.deliveryFeePaid) bits.push('COD due')
  if (o.manualRefundStatus === 'pending') bits.push(`Refund pending ${money(o.refundAmount)}`)
  if (o.manualRefundStatus === 'completed') bits.push('Refund sent')
  return bits
}

function mapFilter(status: string, filter: string) {
  if (filter === 'All') return true
  if (filter === 'Pending') return ['placed', 'supplier_approved', 'supplier_confirmed', 'awaiting_payment'].includes(status)
  if (filter === 'Shipped') return ['delivery_initiated', 'shipped', 'out_for_delivery'].includes(status)
  if (filter === 'Delivered') return status === 'delivered'
  if (filter === 'Cancelled') return ['cancelled', 'supplier_cancelled', 'refunded'].includes(status)
  return true
}

export function RetailerOrders() {
  const [orders, setOrders] = useState<any[]>([])
  const [filter, setFilter] = useState<(typeof filters)[number]>('All')
  const [selected, setSelected] = useState<string[]>([])
  const [params] = useSearchParams()
  const payHint = params.get('pay')
  const paid = params.get('paid')
  const [cancelTarget, setCancelTarget] = useState<any | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [invoiceTarget, setInvoiceTarget] = useState<InvoiceOrder | null>(null)
  const autoOpenedPaid = useRef<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [typeFilter, setTypeFilter] = useState<'All' | 'COD' | 'Online'>('All')
  const [payFilter, setPayFilter] = useState<'All' | 'Paid' | 'Unpaid' | 'Failed'>('All')

  const load = useCallback(async () => {
    const d = await api.get<{ orders: any[] }>('/orders')
    setOrders(d.orders)
    if (paid && autoOpenedPaid.current !== paid) {
      const match = d.orders.find((o: any) => o.orderNumber === paid)
      if (match) {
        autoOpenedPaid.current = paid
        setInvoiceTarget(match)
      }
    }
  }, [paid])

  usePoll(() => void load(), [load])

  const visible = useMemo(
    () =>
      orders.filter((o) => {
        if (!mapFilter(o.status, filter)) return false
        const method = (o.paymentMethod || 'cod').toLowerCase()
        if (typeFilter === 'COD' && method !== 'cod') return false
        if (typeFilter === 'Online' && method === 'cod') return false
        const isPaid = o.paymentStatus === 'paid' || o.productAmountPaid
        if (payFilter === 'Paid' && !isPaid) return false
        if (payFilter === 'Unpaid' && (isPaid || o.paymentStatus === 'failed')) return false
        if (payFilter === 'Failed' && o.paymentStatus !== 'failed') return false
        return true
      }),
    [orders, filter, typeFilter, payFilter],
  )

  const activeFilterCount = (typeFilter !== 'All' ? 1 : 0) + (payFilter !== 'All' ? 1 : 0)

  function resetFilters() {
    setTypeFilter('All')
    setPayFilter('All')
  }

  async function confirmCancel() {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      await api.patch(`/orders/${cancelTarget._id}/status`, { status: 'cancelled' })
      setCancelTarget(null)
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Cancel failed')
    } finally {
      setCancelling(false)
    }
  }

  async function retry(id: string) {
    const res = await api.post<{ payment: { redirectUrl: string } }>(`/orders/${id}/pay`, {})
    const url = res.payment?.redirectUrl
    if (!url) throw new Error('No payment URL')
    window.location.assign(url)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-2xl font-semibold">Orders</h2>
        <Link to="/retailer/products"><Button>+ Place order</Button></Link>
      </div>
      {payHint === 'fail' || payHint === 'cancel' ? (
        <p className="mb-3 text-sm text-danger">Payment {payHint === 'cancel' ? 'cancelled' : 'failed'}. The order was not placed because the delivery fee was not paid.</p>
      ) : null}
      {paid ? <p className="mb-3 text-sm text-primary">Payment received for {paid}.</p> : null}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {filters.map((f) => {
          const count = orders.filter((o) => mapFilter(o.status, f)).length
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm',
                filter === f ? 'bg-ink text-white' : 'bg-subtle text-foreground',
              )}
            >
              {f} {count}
            </button>
          )
        })}
        <Button
          variant="secondary"
          className="h-8 ml-auto"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((v) => !v)}
        >
          Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
        </Button>
      </div>
      {showFilters ? (
        <Card className="mb-4 p-4 flex flex-wrap items-end gap-4">
          <div>
            <Label htmlFor="order-type-filter">Payment type</Label>
            <select
              id="order-type-filter"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
              className="h-10 rounded-[8px] border border-border bg-field px-3 text-sm"
            >
              <option value="All">All types</option>
              <option value="COD">COD</option>
              <option value="Online">Online</option>
            </select>
          </div>
          <div>
            <Label htmlFor="order-pay-filter">Payment status</Label>
            <select
              id="order-pay-filter"
              value={payFilter}
              onChange={(e) => setPayFilter(e.target.value as typeof payFilter)}
              className="h-10 rounded-[8px] border border-border bg-field px-3 text-sm"
            >
              <option value="All">All statuses</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
          <Button variant="ghost" className="h-10" onClick={resetFilters} disabled={!activeFilterCount}>
            Reset filters
          </Button>
        </Card>
      ) : null}
      <Card className="overflow-hidden rounded-[12px]">
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead className="bg-canvas text-left text-muted">
            <tr>
              <th className="px-3 py-3 w-8">
                <input
                  type="checkbox"
                  checked={visible.length > 0 && visible.every((o) => selected.includes(o._id))}
                  onChange={(e) => setSelected(e.target.checked ? visible.map((o) => o._id) : [])}
                  aria-label="Select all orders"
                />
              </th>
              <th className="px-3 py-3 font-medium">Order</th>
              <th className="px-3 py-3 font-medium">Product</th>
              <th className="px-3 py-3 font-medium">Type</th>
              <th className="px-3 py-3 font-medium">Products</th>
              <th className="px-3 py-3 font-medium">Delivery fee</th>
              <th className="px-3 py-3 font-medium">Date</th>
              <th className="px-3 py-3 font-medium">Status</th>
              <th className="px-3 py-3 font-medium w-10"></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((o) => {
              return (
                <tr key={o._id} className="border-t border-border">
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(o._id)}
                      onChange={(e) => setSelected((s) => e.target.checked ? [...s, o._id] : s.filter((id) => id !== o._id))}
                      aria-label={`Select ${o.orderNumber}`}
                    />
                  </td>
                  <td className="px-3 py-3 font-medium">{o.orderNumber}</td>
                  <td className="px-3 py-3">
                    <div className="space-y-2 min-w-[180px]">
                      {(o.items || []).map((it: any, idx: number) => (
                        <div key={idx} className={cn('flex items-center gap-2', it.cancelledAt && 'opacity-60')}>
                          <img src={it.imageUrl || 'https://placehold.co/72x72'} alt={it.name || 'Product'} className="img-outline h-9 w-9 rounded-md object-cover bg-canvas" />
                          <div>
                            <div className={cn('font-medium line-clamp-1', it.cancelledAt && 'line-through')}>{it.name || '—'}</div>
                            <div className="text-xs text-muted">
                              {it.quantity}× · {it.supplier?.businessName || it.supplier?.name || o.supplier?.businessName || 'Supplier'}
                              {it.cancelledAt ? ' · Cancelled by supplier' : ''}
                            </div>
                          </div>
                        </div>
                      ))}
                      {!o.items?.length && <span className="text-muted">—</span>}
                    </div>
                  </td>
                  <td className="px-3 py-3 capitalize">{(o.paymentMethod || 'cod').toUpperCase() === 'COD' ? 'COD' : (o.paymentMethod || 'Online')}</td>
                  <td className="px-3 py-3 tabular-nums">{money(o.subtotal)}</td>
                  <td className="px-3 py-3 tabular-nums">
                    {money(o.deliveryFee ?? 120)}
                    <div className="text-[11px] text-muted">{o.deliveryFeePaid ? 'Paid' : 'Not paid'}</div>
                  </td>
                  <td className="px-3 py-3 text-muted">{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td className="px-3 py-3">
                    <div className="space-y-1">
                      <Badge className={statusTone(o.status)}>{statusLabel(o.status)}</Badge>
                      {payBadges(o).map((b) => (
                        <div key={b} className="text-[11px] text-muted">{b}</div>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {needsPaymentRetry(o) && (
                        <Button className="h-8 text-xs" onClick={() => void retry(o._id).catch((e) => window.alert(e instanceof Error ? e.message : 'Retry failed'))}>Retry pay</Button>
                      )}
                      {!['awaiting_payment', 'cancelled', 'supplier_cancelled'].includes(o.status) && (
                        <Button
                          variant="secondary"
                          className="h-8 text-xs"
                          onClick={() => setInvoiceTarget(o)}
                        >
                          <Printer size={13} /> Invoice
                        </Button>
                      )}
                      {canCancelStatus(o.status) && (
                        <DropdownMenu
                          button={<span className="inline-flex p-1 text-muted" aria-label="Order actions"><MoreVertical size={16} /></span>}
                        >
                          <button className="w-full text-left px-3 py-1.5 text-sm hover:bg-canvas rounded" onClick={() => setCancelTarget(o)}>Cancel</button>
                        </DropdownMenu>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table></div>
        {!visible.length && <p className="p-8 text-center text-muted">No orders yet.</p>}
      </Card>
      <PrintInvoiceModal order={invoiceTarget} onClose={() => setInvoiceTarget(null)} />
      <CancelOrderModal
        open={!!cancelTarget}
        orderNumber={cancelTarget?.orderNumber || ''}
        busy={cancelling}
        onCancel={() => void confirmCancel()}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  )
}
