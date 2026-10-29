// Wires every newsletter form (the shared footer's and the home page's
// "Stay in the Loop" box) to the real POST /api/newsletter/subscribe
// endpoint. One shared script (loaded on every page, since the footer form
// is in the shared footer markup) rather than a per-page file -- selects by
// class, not id, since the forms have no id.
//
// Doesn't use window.MarketplaceAuth.fetchWithAuth -- this needs to work
// even on pages that don't load auth.js (e.g. contact.html), and the
// endpoint is public anyway, so a plain fetch against the same backend
// origin auth.js itself points at is simpler and has no real downside.
//
// Each form has a hidden "website" field no person sees: bots fill it in,
// and the backend then quietly drops the request.

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.newsletter').forEach((form) => {
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button');
    const messageEl = form.parentElement.querySelector('.newsletter-message');

    function showMessage(text) {
      if (!messageEl) return;
      messageEl.textContent = text;
      messageEl.hidden = false;
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = input.value.trim();
      if (!email) return;

      button.disabled = true;
      let res;
      try {
        res = await fetch(`${BACKEND_API_URL}/api/newsletter/subscribe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, website: form.elements.website.value }),
          signal: AbortSignal.timeout(15000),
        });
      } catch {
        res = null;
      }
      button.disabled = false;

      if (!res) {
        showMessage("Couldn't reach the server. Please check your connection and try again.");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showMessage(body.error || 'Failed to subscribe. Please try again.');
        return;
      }

      input.value = '';
      showMessage('Subscribed! Thanks for joining.');
    });
  });
});
