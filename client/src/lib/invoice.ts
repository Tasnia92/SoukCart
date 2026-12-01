export type InvoiceAmountsInput = {
  subtotal?: number
  deliveryFee?: number
  paymentMethod?: string
  paymentStatus?: string
  deliveryFeePaid?: boolean
  productAmountPaid?: boolean
}

/**
 * What the retailer has paid so far and what is still owed. COD orders only pay
 * the delivery fee at checkout; the goods are paid on delivery. `subtotal`
 * already excludes supplier-cancelled lines (their value is refunded separately).
 */
export function invoiceAmounts(order: InvoiceAmountsInput) {
  const subtotal = order.subtotal || 0
  const deliveryFee = order.deliveryFee ?? 120
  const total = subtotal + deliveryFee
  const goodsPaid = order.productAmountPaid === true || order.paymentStatus === 'paid'
  const paid = (order.deliveryFeePaid || goodsPaid ? deliveryFee : 0) + (goodsPaid ? subtotal : 0)
  const due = Math.max(0, total - paid)
  const dueLabel = order.paymentMethod === 'cod' ? 'Due on delivery' : 'Balance due'
  return { subtotal, deliveryFee, total, paid, due, dueLabel }
}
