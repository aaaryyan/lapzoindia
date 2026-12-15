export const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2 }).format(Number(n) || 0);

export const hasPrice = (n) => Number(n) > 0; // items without a price show "Price on request"

export const dateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export const STATUS_LABEL = {
  pending_payment: 'Awaiting payment', confirmed: 'Confirmed', processing: 'Processing', shipped: 'Shipped',
  delivered: 'Delivered', cancelled: 'Cancelled', needs_review: 'Needs review',
  pending: 'Pending', paid: 'Paid', failed: 'Failed', refunded: 'Refunded',
};

// Specs are stored as JSON (key order is not preserved by the database), so show them in a sensible order.
const SPEC_ORDER = ['Part number', 'Condition', 'Processor', 'RAM', 'Storage', 'Display', 'Size', 'Resolution', 'Refresh rate', 'Graphics',
  'Panel type', 'Interface', 'Touch', 'Design', 'Ports', 'Wireless', 'Audio', 'Weight', 'Note'];
export const orderSpecs = (specs = {}) =>
  Object.entries(specs).sort(([a], [b]) => {
    const ia = SPEC_ORDER.indexOf(a); const ib = SPEC_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
