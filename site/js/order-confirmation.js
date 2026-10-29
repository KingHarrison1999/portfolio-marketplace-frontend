// Wires the order confirmation page to the real
// GET /api/orders/by-group/:id endpoint.
//
// Item names and prices are rendered from order_items.title_at_purchase /
// price_at_purchase -- a real snapshot taken at checkout time (see
// checkoutService.checkout) -- rather than live-fetched from the listing.
// A seller editing or removing the listing afterward has no effect on what
// an already-placed order shows, which is the whole point of the
// snapshot: this page used to live-fetch GET /api/listings/:id per item,
// so an edited title/price would silently show up here too. The "Item no
// longer available" fallback below now only fires for pre-migration
// order_items rows that have no snapshot at all (title_at_purchase is
// null) -- not for listings that are merely inactive or deleted, since the
// snapshot covers those cases fine on its own.
//
// The shipping address is the same story, fixed the same way: it used to
// live-fetch the buyer's CURRENT addresses and match by shipping_address_id,
// so editing or deleting that address afterward silently changed or blanked
// what an old confirmation showed. Now rendered from orders.shipping_line1/
// line2/city/postcode/country -- a real snapshot taken at checkout time
// (see checkoutService.checkout). Falls back to the static "Address on
// file." placeholder only for pre-migration orders with no snapshot.
//
// KNOWN GAPS (flagged, not silently worked around):
// - No "Estimated Delivery" section -- there's no shipping/logistics
//   concept anywhere in the schema, so showing a delivery window would be
//   fabricated. Removed entirely rather than faked.
// - The top banner reflects real payment status (see renderPaymentNotice
//   below). Orders are only created once Stripe confirms payment, so new
//   orders always arrive here 'paid'; older orders from before that change
//   can still be pending_payment, and the banner must not imply a charge
//   happened for those.
//
// Multi-seller carts: one Stripe payment covers the whole cart, and the
// backend then creates one order per seller, all sharing this page's
// checkout_group_id -- so each seller's part shows as its own card below.

document.addEventListener('DOMContentLoaded', async () => {
  const loadingEl = document.getElementById('confirmation-loading');
  const notFoundEl = document.getElementById('confirmation-not-found');
  const contentEl = document.getElementById('confirmation-content');
  const ordersEl = document.getElementById('confirmation-orders');
  const addressEl = document.getElementById('confirmation-address');

  function showNotFound() {
    loadingEl.hidden = true;
    contentEl.hidden = true;
    notFoundEl.hidden = false;
  }

  const statusLabels = {
    pending: 'Pending',
    pending_payment: 'Pending Payment',
    paid: 'Paid',
    payment_failed: 'Payment Failed',
    processing: 'Processing',
    shipped: 'Shipped',
    completed: 'Completed',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
  };
  const statusBadgeClass = {
    pending: 'status-badge-pending',
    pending_payment: 'status-badge-pending',
    paid: 'status-badge-delivered',
    payment_failed: 'status-badge-cancelled',
    processing: 'status-badge-pending',
    shipped: 'status-badge-shipped',
    completed: 'status-badge-delivered',
    cancelled: 'status-badge-cancelled',
    refunded: 'status-badge-cancelled',
  };

  // Listing titles and address fields are other users' (or the buyer's own)
  // free-text input -- escape before interpolating into innerHTML so they
  // can't inject markup.
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function renderOrders(orders) {
    ordersEl.innerHTML = '';
    for (const order of orders) {
      const card = document.createElement('aside');
      card.className = 'order-summary';

      const badgeClass = statusBadgeClass[order.status] || 'status-badge-pending';
      const label = statusLabels[order.status] || order.status;

      const heading = document.createElement('h2');
      heading.innerHTML = `Order <span class="order-confirmation-id">#${order.id.slice(0, 8).toUpperCase()}</span> <span class="status-badge ${badgeClass}">${escapeHtml(label)}</span>`;
      card.appendChild(heading);

      const itemsWrap = document.createElement('div');
      itemsWrap.className = 'order-summary-items';
      for (const item of order.order_items) {
        const title = item.title_at_purchase || 'Item no longer available';
        const row = document.createElement('div');
        row.className = 'order-summary-item';
        row.innerHTML = `
          <span class="order-summary-item-name">${escapeHtml(title)} <span class="order-summary-item-qty">&times;${item.quantity}</span></span>
          <span class="order-summary-item-price">£${(Number(item.price_at_purchase) * item.quantity).toFixed(2)}</span>
        `;
        itemsWrap.appendChild(row);
      }
      card.appendChild(itemsWrap);

      const rows = document.createElement('div');
      rows.className = 'order-summary-rows';
      rows.innerHTML = `
        <div class="order-summary-row"><span>Shipping</span><span>Free</span></div>
        <div class="order-summary-row order-summary-total"><span>Total</span><span>£${Number(order.total).toFixed(2)}</span></div>
      `;
      card.appendChild(rows);

      ordersEl.appendChild(card);
    }
  }

  // Items that sold out between checkout and payment: not ordered, refunded
  // through Stripe instead (stripe_refund_id is set once Stripe accepted the
  // refund). Shown as their own card so the buyer can see exactly what
  // happened to that part of their payment.
  function renderRefunds(refunds) {
    if (refunds.length === 0) return;

    const allRefunded = refunds.every((r) => r.stripe_refund_id);
    const total = refunds.reduce((sum, r) => sum + Number(r.amount), 0);

    const card = document.createElement('aside');
    card.className = 'order-summary';

    const heading = document.createElement('h2');
    heading.innerHTML = `Sold out <span class="status-badge status-badge-cancelled">${allRefunded ? 'Refunded' : 'Refund pending'}</span>`;
    card.appendChild(heading);

    const itemsWrap = document.createElement('div');
    itemsWrap.className = 'order-summary-items';
    for (const refund of refunds) {
      const row = document.createElement('div');
      row.className = 'order-summary-item';
      row.innerHTML = `
        <span class="order-summary-item-name">${escapeHtml(refund.title_at_purchase)} <span class="order-summary-item-qty">&times;${refund.quantity}</span> — ${refund.stripe_refund_id ? 'Sold out, refunded' : 'Sold out, refund pending'}</span>
        <span class="order-summary-item-price">£${Number(refund.amount).toFixed(2)}</span>
      `;
      itemsWrap.appendChild(row);
    }
    card.appendChild(itemsWrap);

    const rows = document.createElement('div');
    rows.className = 'order-summary-rows';
    rows.innerHTML = `
      <div class="order-summary-row order-summary-total"><span>${allRefunded ? 'Refunded' : 'To be refunded'}</span><span>£${total.toFixed(2)}</span></div>
    `;
    card.appendChild(rows);

    const note = document.createElement('p');
    note.textContent = allRefunded
      ? 'These sold out before your payment went through, so they were not ordered. The amount has been refunded to your card; it can take 5–10 business days to show.'
      : 'These sold out before your payment went through, so they were not ordered. Your refund is being processed.';
    card.appendChild(note);

    ordersEl.appendChild(card);
  }

  function renderPaymentNotice(orders, refunds) {
    const notice = document.getElementById('confirmation-payment-notice');
    const allPaid = orders.every((o) => o.status === 'paid');
    if (orders.length === 0) {
      contentEl.querySelector('h1').textContent = 'Sold Out — Refunded';
      notice.innerHTML = 'Sorry — everything in this order sold out before your payment went through, so nothing was ordered and your payment has been refunded.';
    } else if (refunds.length > 0) {
      notice.innerHTML =
        'Thank you — your payment was successful and your order is confirmed. ' +
        '<strong>Some items sold out</strong> before your payment went through and have been refunded (see below).';
    } else if (allPaid) {
      notice.innerHTML = 'Thank you — your payment was successful and your order is confirmed.';
    } else {
      notice.innerHTML =
        'Thank you — your order has been placed. One or more orders above are still ' +
        '<strong>Pending Payment</strong> — no charge has been made for those yet.';
    }
  }

  function renderAddress(order) {
    if (!order.shipping_line1) return; // pre-migration order, no snapshot -- leave the static placeholder

    const snapshot = {
      line1: order.shipping_line1,
      line2: order.shipping_line2,
      city: order.shipping_city,
      postcode: order.shipping_postcode,
      country: order.shipping_country,
    };
    addressEl.innerHTML = window.MarketplaceAddresses.formatAddressLines(snapshot).map(escapeHtml).join('<br />');
  }

  const params = new URLSearchParams(window.location.search);
  const checkoutGroupId = params.get('checkout_group_id');

  if (!checkoutGroupId) {
    showNotFound();
    return;
  }

  const session = await window.MarketplaceAuth.getSession();
  if (!session) {
    showNotFound();
    return;
  }

  const res = await window.MarketplaceAuth.fetchWithAuth(`/api/orders/by-group/${encodeURIComponent(checkoutGroupId)}`);
  if (!res.ok) {
    showNotFound();
    return;
  }

  const body = await res.json();
  const orders = body.orders || [];
  const refunds = body.refunds || [];
  if (orders.length === 0 && refunds.length === 0) {
    showNotFound();
    return;
  }

  renderOrders(orders);
  renderRefunds(refunds);
  renderPaymentNotice(orders, refunds);
  if (orders.length > 0) {
    renderAddress(orders[0]);
  } else {
    // Nothing is being shipped.
    addressEl.closest('.order-confirmation-address').hidden = true;
  }

  loadingEl.hidden = true;
  contentEl.hidden = false;
});
