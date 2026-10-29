document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.form-shell-fields');
  const messageEl = document.getElementById('form-message');
  const submitBtn = form.querySelector('button[type="submit"]');

  // ?next=sell (from the header's "Sell Now", via login.html): keep it on
  // the "Log in" link, so signing in after verifying the email still goes
  // on to the seller area.
  const fromSellNow = new URLSearchParams(window.location.search).get('next') === 'sell';
  if (fromSellNow) {
    const loginLink = document.querySelector('a[href="login.html"]');
    if (loginLink) loginLink.href = 'login.html?next=sell';
  }

  function showMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = `form-message is-visible form-message-${type}`;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    if (password !== confirmPassword) {
      showMessage('Passwords do not match.', 'error');
      return;
    }

    const problem = window.MarketplaceAuth.passwordProblem(password);
    if (problem) {
      showMessage(problem, 'error');
      return;
    }

    submitBtn.disabled = true;
    // The confirmation link lands on the login page (keeping ?next=sell).
    // Supabase only honours this if the URL is on the project's allowed
    // Redirect URLs; otherwise it falls back to the project's Site URL.
    const { data, error } = await window.MarketplaceAuth.supabaseClient.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/login.html${fromSellNow ? '?next=sell' : ''}` },
    });
    submitBtn.disabled = false;

    if (error) {
      showMessage(error.message, 'error');
      return;
    }

    // Signed in straight away (no email confirmation required): go on.
    if (fromSellNow && data && data.session) {
      window.location.href = await window.MarketplaceAuth.getSellDestination();
      return;
    }

    showMessage('Check your email to verify your account before logging in.', 'success');
    form.reset();
  });
});
