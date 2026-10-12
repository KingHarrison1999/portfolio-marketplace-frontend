// Wires checkout/success.html -- where Stripe redirects the buyer back to
// after a successful Checkout Session -- to the real
// GET /api/checkout/session-status endpoint.
//
// Orders are created only once Stripe confirms payment: normally by the
// backend's Stripe webhook, and otherwise by session-status itself, which
// fulfils a paid session that the webhook hasn't reached yet. Either way
// the response carries the checkout_group_id the "View Order" link needs.
// The short polling loop covers the moment between Stripe redirecting here
// and Stripe marking the session paid.

const POLL_ATTEMPTS = 5;
const POLL_DELAY_MS = 1500;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

document.addEventListener('DOMContentLoaded', async () => {
  const loadingEl = document.getElementById('success-loading');
  const signinRequiredEl = document.getElementById('success-signin-required');
  const notFoundEl = document.getElementById('success-not-found');
  const paidEl = document.getElementById('success-paid');
  const notPaidEl = document.getElementById('success-not-paid');
  const viewOrderLink = document.getElementById('success-view-order-link');
  const partialRefundNote = document.getElementById('success-partial-refund-note');
  const refundedEl = document.getElementById('success-refunded');
  const refundDetailsLink = document.getElementById('success-refund-details-link');

  function showOnly(el) {
    for (const candidate of [loadingEl, signinRequiredEl, notFoundEl, paidEl, notPaidEl, refundedEl]) {
      candidate.hidden = candidate !== el;
    }
  }

  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('session_id');
  if (!sessionId) {
    showOnly(notFoundEl);
    return;
  }

  const session = await window.MarketplaceAuth.getSession();
  if (!session) {
    showOnly(signinRequiredEl);
    return;
  }

  showOnly(loadingEl);

  let body = null;

  for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
    const res = await window.MarketplaceAuth.fetchWithAuth(
      `/api/checkout/session-status?session_id=${encodeURIComponent(sessionId)}`,
    );

    if (!res.ok) {
      body = null;
      break;
    }

    body = await res.json();
    if (body.status === 'paid') break;

    if (attempt < POLL_ATTEMPTS - 1) {
      await sleep(POLL_DELAY_MS);
    }
  }

  if (!body || !body.status) {
    showOnly(notFoundEl);
    return;
  }

  if (body.status === 'paid') {
    const detailsHref = body.checkout_group_id
      ? `../order-confirmation.html?checkout_group_id=${encodeURIComponent(body.checkout_group_id)}`
      : '../account/orders.html';

    // Items that sold out while the buyer was paying are refunded rather
    // than ordered (refunded_items); if that was everything, no order exists.
    if (body.orders === 0 && body.refunded_items > 0) {
      refundDetailsLink.href = detailsHref;
      showOnly(refundedEl);
      return;
    }

    viewOrderLink.href = detailsHref;
    partialRefundNote.hidden = !(body.refunded_items > 0);
    showOnly(paidEl);
    return;
  }

  // Not paid after every attempt -- say so plainly rather than implying
  // success.
  showOnly(notPaidEl);
});
