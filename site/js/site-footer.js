// The one shared site footer -- markup lives here and nowhere else.
// Every page includes this as a plain (non-deferred) script exactly where
// the footer belongs:
//
//   <script src="js/site-footer.js"></script>      (or ../js/... in a subfolder)
//
// It runs synchronously and inserts the footer in place of its own <script>
// tag, so the footer is in the DOM before DOMContentLoaded -- js/newsletter.js
// (which wires the .newsletter form on DOMContentLoaded) keeps working
// unchanged. Styles live in Styles/site-footer.css.
//
// A page whose main content loads after the footer is drawn (browse.html,
// listing.html) puts data-content-pending on <body>: the footer stays
// invisible -- but keeps its place -- until the page removes the attribute
// once that content is in, so the footer isn't seen jumping down the page
// (a big layout shift). If that never happens, it shows after a few seconds.
//
// Links are resolved against this script's own URL rather than the page's,
// so the same markup works from site root pages and subfolder pages
// (account/, admin/, checkout/, seller/, shared/) alike.
(function () {
  const script = document.currentScript;
  if (!script) return;

  const root = script.src.replace(/js\/site-footer\.js(\?.*)?$/, '');

  // Copyright year comes from the visitor's clock, so it rolls over on
  // its own every January instead of needing a manual edit.
  const year = new Date().getFullYear();

  // The one place the contact address lives (footer and privacy.html).
  const CONTACT_EMAIL = 'kingharrison1999@gmail.com';

  const markup = `
  <footer class="site-footer">
  <div class="contact-footer">
    <div class="footer-cta-band">
      <div class="footer-cta-inner">
        <div class="cta-right">
          <p class="cta-text">READY TO START?</p>
          <h2 class="cta-heading">Contact us<span class="cta-underline"></span></h2>
          <a class="cta-button" href="${root}contact.html" aria-label="Contact us"><i class="fa-solid fa-arrow-right"></i></a>
        </div>
      </div>
    </div>
    <div class="footer-dark-band">
      <div class="footer-dark-inner">
        <div class="footer-contact-row">
          <div class="footer-office">
            <h3 class="office-heading">Office</h3>
            <p class="office-address">Manchester, England</p>
            <p class="office-email"><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
          </div>
          <div class="footer-office">
            <h3 class="office-heading">Quick Links</h3>
            <p><a href="${root}browse.html">Browse</a></p>
            <p><a href="${root}terms.html">Terms of Service</a></p>
            <p><a href="${root}privacy.html">Privacy</a></p>
            <p><a href="${root}shipping-returns.html">Shipping &amp; Returns</a></p>
          </div>
        </div>
        <hr class="footer-divider" />
        <div class="footer-newsletter">
          <h3 class="newsletter-heading">Newsletter</h3>
          <form class="newsletter">
            <input type="email" placeholder="Your email" aria-label="Your email" autocomplete="email" maxlength="254" required />
            <div aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" /></div>
            <button type="submit">Subscribe</button>
          </form>
          <p class="newsletter-consent">We'll only use your email for this. See our <a href="${root}privacy.html">Privacy Policy</a>.</p>
          <div class="newsletter-message" hidden></div>
        </div>
        <div class="footer-follow">
          <h3 class="social-heading">Follow</h3>
          <div class="footer-social-icons">
            <a href="https://x.com/" target="_blank" rel="noreferrer noopener" aria-label="X"><i class="fa-brands fa-x-twitter"></i></a>
            <a href="https://instagram.com/" target="_blank" rel="noreferrer noopener" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
            <a href="https://facebook.com/" target="_blank" rel="noreferrer noopener" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="hk-footer">
    <a class="copyright-link" href="https://progress-dev.com" target="_blank" rel="noopener">
      <div class="copyright">
        <p>${year} <span class="fa-solid fa-copyright"></span> Copyright InSeason - All Rights Reserved. Built by <span class="copyright-name">Harrison King</span>.<span class="copyright-sr"> (opens in a new tab)</span></p>
      </div>
    </a>
  </div>
  </footer>`;

  script.insertAdjacentHTML('beforebegin', markup);
  // Pages (privacy.html) that quote the contact address take it from here.
  document.querySelectorAll('[data-contact-email]').forEach((el) => {
    el.textContent = CONTACT_EMAIL;
    if (el.tagName === 'A') el.href = `mailto:${CONTACT_EMAIL}`;
  });

  if (document.body && document.body.hasAttribute('data-content-pending')) {
    setTimeout(() => document.body.removeAttribute('data-content-pending'), 6000);
  }
})();
