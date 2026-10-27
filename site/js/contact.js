// Wires contact.html to the real POST /api/contact endpoint (sends a real
// email to the business inbox). The endpoint is public, so a plain fetch
// against the same backend origin auth.js points at is enough.
const CONTACT_API_URL = 'https://portfolio-marketplace-backend-production.up.railway.app/api/contact';
const NOT_SENT_MESSAGE = "Sorry, messages can't be sent right now. Please try again later.";
// The backend's 400 texts are API-style ("name, email, and message are
// required"); the inputs' own required/maxlength/type checks catch most cases
// first, so one friendly line covers what's left (e.g. whitespace-only).
const INVALID_MESSAGE = 'Please fill in your name, a valid email address and a message.';
const TIMEOUT_MS = 15000;

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('contact-form');
  const nameInput = document.getElementById('name');
  const emailInput = document.getElementById('email');
  const messageInput = document.getElementById('message');
  const submitBtn = document.getElementById('contact-submit-btn');
  const messageEl = document.getElementById('contact-form-message');

  function showMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = `form-message is-visible form-message-${type}`;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    messageEl.className = 'form-message';

    let res;
    let body = {};
    try {
      res = await fetch(CONTACT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          message: messageInput.value.trim(),
        }),
        // A stalled backend would otherwise leave the button stuck on "Sending…".
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      body = await res.json().catch(() => ({}));
    } catch {
      res = null;
    }
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send message';

    // Anything short of "sent" leaves the form as typed, so the visitor
    // doesn't lose their message. The backend answers 200 with
    // status 'not_sent' when it can't send email (e.g. no email key set).
    if (!res || !res.ok || body.status !== 'sent') {
      showMessage(res && res.status === 400 ? INVALID_MESSAGE : NOT_SENT_MESSAGE, 'error');
      return;
    }

    form.reset();
    showMessage("Message sent. We'll get back to you soon.", 'success');
  });
});
