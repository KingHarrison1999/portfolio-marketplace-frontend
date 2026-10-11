document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.form-shell-fields');
  const messageEl = document.getElementById('form-message');
  const submitBtn = form.querySelector('button[type="submit"]');

  function showMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = `form-message is-visible form-message-${type}`;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('email').value.trim();

    submitBtn.disabled = true;
    const { error } = await window.MarketplaceAuth.supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/password-update.html`,
    });
    submitBtn.disabled = false;

    // A send that was refused (rate limit, invalid address, outage) says so,
    // rather than promising an email that won't arrive. None of these depend
    // on whether the address is registered, so they don't reveal that.
    if (error) {
      const text = error.status === 429
        ? 'Too many emails have been sent recently. Please wait a few minutes and try again.'
        : `We couldn't send a reset email: ${error.message}`;
      showMessage(text, 'error');
      return;
    }

    // Otherwise the same message either way -- resetPasswordForEmail doesn't
    // reveal whether the address is registered, and neither should this UI.
    showMessage("If an account exists for that email, you'll receive a password reset link shortly.", 'success');
    form.reset();
  });
});
