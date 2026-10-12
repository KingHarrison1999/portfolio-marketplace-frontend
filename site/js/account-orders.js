// Wires account/orders.html to the real GET /api/orders/mine endpoint --
// every order the signed-in buyer has ever placed, across every checkout
// and every seller, newest first. Items that sold out between checkout and
// payment were refunded instead of ordered; each shows as its own
// "Sold out, refunded" row so the buyer can see where their money went.

document.addEventListener('DOMContentLoaded', async () => {
  const signinMessageEl = document.getElementById('orders-signin-message');
  const emptyEl = document.getElementById('orders-empty');
  const tableWrap = document.getElementById('orders-table-wrap');
  const tbody = document.getElementById('orders-tbody');

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  const STATUS_LABELS = {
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
  const STATUS_BADGE_CLASS = {
    pending: 'status-badge-pending',
    pending_payment: 'status-badge-pending',
    paid: 'status-badge-shipped',
    processing: 'status-badge-shipped',
    shipped: 'status-badge-shipped',
    completed: 'status-badge-delivered',
    payment_failed: 'status-badge-cancelled',
    cancelled: 'status-badge-cancelled',
    refunded: 'status-badge-cancelled',
  };

  function refundRow(refund) {
    const tr = document.createElement('tr');
    const dateText = refund.created_at ? new Date(refund.created_at).toLocaleDateString() : '—';
    // stripe_refund_id is only set once Stripe has accepted the refund.
    const label = refund.stripe_refund_id ? 'Sold out, refunded' : 'Sold out, refund pending';
    tr.innerHTML = `
      <td>—</td>
      <td>${dateText}</td>
      <td>${escapeHtml(refund.title_at_purchase)} × ${refund.quantity}</td>
      <td><span class="status-badge status-badge-cancelled">${label}</span></td>
      <td>£${Number(refund.amount).toFixed(2)} refunded</td>
      <td class="list-table-actions">
        <a href="../order-confirmation.html?checkout_group_id=${encodeURIComponent(refund.checkout_group_id)}" class="cart-item-action">View</a>
      </td>
    `;
    return tr;
  }

  function renderOrders(orders, refunds) {
    if (orders.length === 0 && refunds.length === 0) {
      tableWrap.hidden = true;
      emptyEl.hidden = false;
      return;
    }

    tableWrap.hidden = false;
    emptyEl.hidden = true;
    tbody.innerHTML = '';

    const rows = [
      ...orders.map((order) => ({ at: order.created_at, order })),
      ...refunds.map((refund) => ({ at: refund.created_at, refund })),
    ].sort((a, b) => new Date(b.at) - new Date(a.at));

    for (const { order, refund } of rows) {
      if (refund) {
        tbody.appendChild(refundRow(refund));
        continue;
      }
      const tr = document.createElement('tr');
      const items = order.order_items || [];
      const itemsSummary = items
        .map((item) => `${escapeHtml(item.title_at_purchase || 'Item no longer available')} × ${item.quantity}`)
        .join(', ');
      const dateText = order.created_at ? new Date(order.created_at).toLocaleDateString() : '—';
      const badgeClass = STATUS_BADGE_CLASS[order.status] || 'status-badge-pending';
      const statusLabel = STATUS_LABELS[order.status] || order.status;
      const shortId = order.id.slice(0, 8);

      tr.innerHTML = `
        <td>#${escapeHtml(shortId)}</td>
        <td>${dateText}</td>
        <td>${itemsSummary || '—'}</td>
        <td><span class="status-badge ${badgeClass}">${escapeHtml(statusLabel)}</span></td>
        <td>£${Number(order.total).toFixed(2)}</td>
        <td class="list-table-actions">
          <a href="../order-confirmation.html?checkout_group_id=${encodeURIComponent(order.checkout_group_id)}" class="cart-item-action">View</a>
        </td>
      `;

      tbody.appendChild(tr);
    }
  }

  const session = await window.MarketplaceAuth.getSession();
  if (!session) {
    signinMessageEl.className = 'form-message is-visible form-message-error';
    signinMessageEl.hidden = false;
    return;
  }

  const res = await window.MarketplaceAuth.fetchWithAuth('/api/orders/mine');
  if (!res.ok) {
    signinMessageEl.textContent = 'Failed to load your orders.';
    signinMessageEl.className = 'form-message is-visible form-message-error';
    signinMessageEl.hidden = false;
    return;
  }

  const body = await res.json();
  renderOrders(body.orders || [], body.refunds || []);
});
