import { X } from 'lucide-react'
import { Button } from '@/components/ui'
import { cn, money, statusLabel } from '@/lib/utils'
import { invoiceAmounts } from '@/lib/invoice'

type InvoiceItem = {
  name?: string
  unit?: string
  price?: number
  quantity?: number
  lineTotal?: number
  cancelledAt?: string
  supplier?: { businessName?: string; name?: string }
}

export type InvoiceOrder = {
  _id: string
  orderNumber?: string
  createdAt?: string | null
  confirmedAt?: string | null
  deliveredAt?: string | null
  status?: string
  items?: InvoiceItem[]
  subtotal?: number
  deliveryFee?: number
  paymentMethod?: string
  paymentStatus?: string
  deliveryFeePaid?: boolean
  productAmountPaid?: boolean
  recipientName?: string
  recipientMobile?: string
  deliveryAddress?: string
  retailer?: { name?: string; businessName?: string; phone?: string; email?: string }
  supplier?: { businessName?: string; name?: string }
  notes?: string
}

function fmtDate(at?: string | null) {
  return at ? new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'
}

function supplierName(s?: { businessName?: string; name?: string }) {
  return s?.businessName || s?.name || 'SoukCart Supplier'
}

export function InvoiceSheet({ order, className }: { order: InvoiceOrder; className?: string }) {
  // Lines a supplier cancelled are not billed.
  const items = (order.items || []).filter((it) => !it.cancelledAt)
  const { subtotal, deliveryFee, total, paid, due, dueLabel } = invoiceAmounts(order)
  const placedOn = fmtDate(order.createdAt)
  const completedOn = order.deliveredAt ? fmtDate(order.deliveredAt) : fmtDate(order.confirmedAt)
  const billTo = order.retailer?.businessName || order.retailer?.name || 'Retailer'

  const isPaidFull = order.paymentStatus === 'paid' || order.productAmountPaid
  const paymentStatus = isPaidFull
    ? 'Paid'
    : order.paymentStatus === 'refunded'
      ? 'Refunded'
      : order.paymentMethod === 'cod'
        ? 'Pending (COD)'
        : 'Pending'
  const paymentTone = isPaidFull
    ? 'bg-success-soft text-success'
    : order.paymentStatus === 'refunded'
      ? 'bg-danger-soft text-danger-ink'
      : 'bg-warning-soft text-warning'

  const rows = items.map((it, i) => ({
    key: i,
    name: it.name || 'Item',
    unit: it.unit || 'unit',
    qty: it.quantity || 0,
    price: it.price || 0,
    lineTotal: it.lineTotal ?? ((it.price || 0) * (it.quantity || 0)),
  }))

  return (
    <div className={cn('bg-white text-ink', className)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-6 border-b-[3px] border-primary pb-5">
        <div className="flex items-center gap-3">
          <img
            src="/brand/logo-soukcart.png"
            alt="SoukCart"
            className="h-14 w-auto object-contain"
          />
        </div>
        <div className="text-right">
          <div className="font-display text-3xl font-bold tracking-tight text-ink">INVOICE</div>
          <div className="mt-1 font-medium text-primary">{order.orderNumber || '—'}</div>
          <span className={cn('mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', paymentTone)}>
            {paymentStatus}
          </span>
        </div>
      </div>

      {/* Meta / bill / supplier */}
      <div className="mt-5 grid grid-cols-2 gap-6 sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Billed to</p>
          <p className="mt-1 font-semibold">{billTo}</p>
          <p className="text-sm text-muted">{order.recipientName || ''}</p>
          {order.deliveryAddress ? <p className="mt-1 text-sm text-muted">{order.deliveryAddress}</p> : null}
          {order.recipientMobile ? <p className="mt-1 text-sm text-muted">{order.recipientMobile}</p> : null}
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Supplied by</p>
          <p className="mt-1 font-semibold">{supplierName(order.supplier)}</p>
          {order.paymentMethod === 'cod' ? (
            <p className="mt-1 text-sm text-muted">Payment: Collect on delivery</p>
          ) : (
            <p className="mt-1 text-sm text-muted">Payment: Online ({paymentStatus})</p>
          )}
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Details</p>
          <div className="mt-1 space-y-1 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted">Order date</span>
              <span className="font-medium">{placedOn}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted">Status</span>
              <span className="font-medium">{order.status ? statusLabel(order.status) : (order.deliveredAt ? 'Delivered' : order.confirmedAt ? 'Confirmed' : 'Pending confirm')}</span>
            </div>
            {order.confirmedAt && (
              <div className="flex justify-between gap-4">
                <span className="text-muted">Completed</span>
                <span className="font-medium">{completedOn}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="mt-7">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-cream text-left text-[11px] font-semibold uppercase tracking-wider text-cream-ink">
              <th className="rounded-l-md px-3 py-2.5 font-semibold">Item</th>
              <th className="px-3 py-2.5 text-right font-semibold">Unit</th>
              <th className="px-3 py-2.5 text-center font-semibold">Qty</th>
              <th className="px-3 py-2.5 text-right font-semibold">Unit price</th>
              <th className="rounded-r-md px-3 py-2.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-border">
                <td className="px-3 py-2.5 font-medium text-ink">{r.name}</td>
                <td className="px-3 py-2.5 text-right text-muted capitalize">{r.unit}</td>
                <td className="px-3 py-2.5 text-center text-muted">{r.qty}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-muted">{money(r.price)}</td>
                <td className="px-3 py-2.5 text-right font-medium tabular-nums">{money(r.lineTotal)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="px-3 py-2.5 text-muted">No line items.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="mt-5 flex justify-end">
        <div className="w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between gap-6">
            <span className="text-muted">Subtotal</span>
            <span className="tabular-nums">{money(subtotal)}</span>
          </div>
          <div className="flex justify-between gap-6">
            <span className="text-muted">Delivery fee</span>
            <span className="tabular-nums">{money(deliveryFee)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-6 border-t-2 border-primary pt-2.5">
            <span className="text-base font-bold">Total</span>
            <span className="text-lg font-bold tabular-nums text-primary">{money(total)}</span>
          </div>
          <div className="flex justify-between gap-6 pt-1">
            <span className="text-muted">Paid</span>
            <span className="tabular-nums">{money(paid)}</span>
          </div>
          <div className="flex justify-between gap-6 font-semibold">
            <span>{dueLabel}</span>
            <span className="tabular-nums">{money(due)}</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 flex items-center justify-between border-t border-border pt-4 text-sm">
        <p className="text-muted">
          Thank you for ordering with SoukCart{order.notes ? ` · ${order.notes}` : ''}.
        </p>
        <p className="font-semibold text-primary">soukcart</p>
      </div>
    </div>
  )
}

export function PrintInvoiceModal({ order, onClose }: { order: InvoiceOrder | null; onClose: () => void }) {
  if (!order) return null
  return (
    <div className="invoice-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/40 p-4 sm:p-8">
      <div className="invoice-modal-card w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
        <div className="invoice-toolbar flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <p className="text-sm font-semibold">Invoice preview</p>
          <div className="flex items-center gap-2">
            <Button onClick={() => window.print()}>Print / Save PDF</Button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="rounded-lg p-2 text-muted transition-colors hover:bg-canvas"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="invoice-sheet p-6 sm:p-8">
          <InvoiceSheet order={order} />
        </div>
      </div>
    </div>
  )
}