// Shared Supabase auth client for static pages. Requires the Supabase JS
// CDN script (window.supabase) to be loaded first, without `defer`, before
// this file.

const SUPABASE_URL = 'https://wtjhtsjvbmkanjvgnxvs.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind0amh0c2p2Ym1rYW5qdmdueHZzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5MTcxMTQsImV4cCI6MjEwNDQ5MzExNH0.Ad7BmtDgXzM22bY63qQYX0C6adDksZj0iHMd-CXIapQ';
// The one backend URL for every script: local backend when the site is opened
// on localhost/127.0.0.1, Railway everywhere else.
const BACKEND_API_URL = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://localhost:4000'
  : 'https://portfolio-marketplace-backend-production.up.railway.app';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Returns the current session, or null if there isn't one or the check
// fails. Never throws, so callers don't need a try/catch just to render a
// logged-out state.
async function getSession() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) {
      console.error('Failed to get Supabase session:', error.message);
      return null;
    }
    return data.session;
  } catch (err) {
    console.error('Failed to get Supabase session:', err);
    return null;
  }
}

// fetch() wrapper that attaches the current session's access token as an
// Authorization: Bearer header. Relative paths (e.g. "/api/health") are
// resolved against the backend API; absolute URLs are used as-is. Falls
// back to an unauthenticated request if there's no session, rather than
// throwing, so callers can rely on the backend's own 401 handling.
async function fetchWithAuth(path, options = {}) {
  // A public GET the page already started in its <head> (window.__early, see the inline
  // script in index/browse/listing.html): reuse it instead of waiting for the session check.
  const early = !options.method && window.__early && window.__early[path];
  if (early && Date.now() - early.t < 10000) {
    const res = await early.r;
    if (res) return res.clone();
  }
  const session = await getSession();
  const headers = new Headers(options.headers || {});
  if (session) {
    headers.set('Authorization', `Bearer ${session.access_token}`);
  }
  const url = /^https?:\/\//i.test(path) ? path : `${BACKEND_API_URL}${path}`;
  return fetch(url, { ...options, headers });
}

// Where the header's "Sell Now" button leads, as a path from the site root:
// signed out -> log in (then on to the seller area, see js/login.js);
// a seller or admin -> the new-listing form; anyone else -> the "Become a
// Seller" section of account settings. Never throws.
const SELL_SIGNED_OUT = 'login.html?next=sell';
const SELL_SELLER = 'seller/listing-form.html';
const SELL_BECOME_SELLER = 'account/settings.html#seller-status-section';

async function getSellDestination() {
  const session = await getSession();
  if (!session) return SELL_SIGNED_OUT;
  try {
    const res = await fetchWithAuth('/api/profile');
    if (res.ok) {
      const role = (await res.json()).profile?.role;
      if (role === 'seller' || role === 'admin') return SELL_SELLER;
    }
  } catch (err) {
    console.warn('getSellDestination: profile check failed.', err);
  }
  return SELL_BECOME_SELLER;
}

// "Log out" links ([data-sign-out], in the account / seller / admin
// sidebars): sign out, then follow the link. Hidden when signed out.
document.addEventListener('DOMContentLoaded', async () => {
  const links = document.querySelectorAll('[data-sign-out]');
  if (links.length === 0) return;
  const session = await getSession();
  links.forEach((link) => {
    const item = link.closest('li') || link;
    item.hidden = !session;
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      try {
        await supabaseClient.auth.signOut();
      } catch (err) {
        console.error('Sign out failed:', err);
      }
      window.location.href = link.href;
    });
  });
});

// Returns an error message if the password breaks our rule (8+ characters,
// with a letter and a number), else ''.
function passwordProblem(password) {
  if (password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)) return '';
  return 'Password must be at least 8 characters, with letters and numbers.';
}

window.MarketplaceAuth = {
  passwordProblem,
  supabaseClient,
  getSession,
  fetchWithAuth,
  getSellDestination,
};
