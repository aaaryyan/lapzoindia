import { Link } from 'react-router-dom';
import { Seo } from '../lib/head.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { useSite } from '../lib/site.jsx';

const crumbs = [{ name: 'Home', path: '/' }, { name: 'Privacy Policy', path: '/privacy-policy' }];
const UPDATED = '1 November 2026';

export default function Privacy() {
  const site = useSite();
  return (
    <div className="container section narrow policy">
      <Seo
        title="Privacy Policy | Lapzo India"
        description="How Lapzo India (SPS Laptop Parts Pvt. Ltd.) collects, uses and protects your information: accounts, orders, payments, cookies, analytics and your rights."
        path="/privacy-policy" crumbs={crumbs}
      />
      <Breadcrumbs crumbs={crumbs} />
      <span className="eyebrow">Legal</span>
      <h1>Privacy Policy</h1>
      <p className="muted">Last updated: {UPDATED}</p>
      <p>
        This policy explains how {site.legalName} (&ldquo;{site.name}&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;), based at Nehru Place, New Delhi, India,
        handles personal information when you visit this website, create an account, place an order or contact us.
      </p>

      <h2>1. Information we collect</h2>
      <ul className="plain-list">
        <li><strong>Account details:</strong> your name, email address, phone number and a password. Passwords are stored only in hashed (scrambled) form; we cannot read them.</li>
        <li><strong>Order and delivery details:</strong> the products you buy, delivery address, contact details for the order, order status and payment status.</li>
        <li><strong>Payment information:</strong> payments are processed by Razorpay. Your card, UPI or bank details are entered on Razorpay&rsquo;s secure payment window and are <strong>never seen or stored by us</strong>. We keep only references such as the Razorpay order and payment IDs, the amount and whether the payment succeeded.</li>
        <li><strong>Messages you send us:</strong> what you write in the contact form (name, email, optional phone, subject and message). To help prevent spam we also keep a one-way scrambled (hashed) form of your connection address, not the address itself.</li>
        <li><strong>Technical and cookie data:</strong> small files and browser storage needed to run the site (see section 5), and, only if you agree, analytics data (see section 6).</li>
      </ul>

      <h2>2. How we use your information</h2>
      <ul className="plain-list">
        <li>To create and manage your account and let you sign in.</li>
        <li>To process, deliver and support your orders, confirm payments and keep accounting records.</li>
        <li>To reply to your messages and questions.</li>
        <li>To keep the website secure, prevent fraud and spam, and fix problems.</li>
        <li>With your consent, to understand how the website is used so we can improve it.</li>
      </ul>
      <p>We do not sell your personal information, and we do not use it for advertising profiles.</p>

      <h2>3. Who we share it with</h2>
      <p>We share information only with service providers that help us run the shop, and only as needed for that purpose:</p>
      <ul className="plain-list">
        <li><strong>Razorpay</strong> for payment processing.</li>
        <li>Our <strong>hosting and database</strong> providers, which store the website&rsquo;s data.</li>
        <li>Our <strong>email service</strong>, which delivers contact-form messages to us.</li>
        <li><strong>Google Analytics</strong>, if you accept analytics cookies.</li>
        <li>Delivery partners, authorities or professional advisers where the law requires or an order needs to be fulfilled.</li>
      </ul>
      <p>Some of these providers may process data outside India.</p>

      <h2 id="cookies">4. Retention</h2>
      <p>We keep account, order and payment records for as long as needed to provide our service and to meet legal, tax and accounting obligations. Contact messages are kept for as long as needed to answer and follow up on your request. You can ask us to delete your account or messages (see section 8), subject to records we are legally required to keep.</p>

      <h2>5. Cookies and similar technologies</h2>
      <p>The table lists what this website stores in your browser.</p>
      <div className="table-wrap policy-table">
        <table className="table">
          <thead><tr><th>Name</th><th>Purpose</th><th>Type</th><th>Duration</th></tr></thead>
          <tbody>
            <tr><td>lz_token</td><td>Keeps you signed in to your customer account.</td><td>Strictly necessary cookie</td><td>Up to 7 days</td></tr>
            <tr><td>lapzo_cart_v1</td><td>Remembers the items in your cart on this device.</td><td>Strictly necessary browser storage</td><td>Until you clear it</td></tr>
            <tr><td>lapzo_consent_v1</td><td>Remembers your cookie choice.</td><td>Strictly necessary browser storage</td><td>Until you clear it</td></tr>
            <tr><td>lapzo_ga_purchases</td><td>Prevents a purchase being counted twice in analytics (order numbers only).</td><td>Browser storage, only after analytics consent</td><td>Until you clear it</td></tr>
            <tr><td>_ga, _ga_*</td><td>Google Analytics: distinguishes visits and pages viewed.</td><td>Analytics cookie, only with your consent</td><td>Up to 2 years</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Strictly necessary items cannot be switched off because the shop would not work without them.
        {site.gaId
          ? <> You can change your analytics choice at any time: <button type="button" className="link-btn" onClick={() => window.dispatchEvent(new Event('lapzo:open-consent'))}>open cookie settings</button>.</>
          : ' Analytics cookies are currently not in use on this website.'}
      </p>

      <h2>6. Analytics</h2>
      <p>
        {site.gaId
          ? 'If you accept analytics, we use Google Analytics 4 to count page views and shopping activity (for example product views, items added to the cart, reaching checkout and completed purchases) so we can see which pages and products are useful. We send product names, prices and order numbers only. We never send your name, email, phone number, address, password or payment details to analytics, and we do not use advertising features. If you choose "Essential only", Google Analytics is not loaded at all.'
          : 'We do not currently use analytics on this website. If we introduce Google Analytics, it will load only after you give consent, and this policy will be updated.'}
      </p>

      <h2>7. Security</h2>
      <p>We protect your information with measures including encrypted (HTTPS) connections, hashed passwords, restricted staff access and secure payment processing through Razorpay. No online service can be completely risk-free, so please choose a strong, unique password.</p>

      <h2>8. Your rights and choices</h2>
      <p>Subject to applicable law (including India&rsquo;s Digital Personal Data Protection Act, 2023, and, for visitors in the EU/UK, the GDPR), you may ask us to:</p>
      <ul className="plain-list">
        <li>tell you what personal information we hold about you and give you a copy;</li>
        <li>correct information that is inaccurate or incomplete;</li>
        <li>delete your information or close your account;</li>
        <li>withdraw a consent you gave (for example analytics cookies) at any time;</li>
        <li>raise a complaint or grievance about how your information is handled.</li>
      </ul>
      <p>
        To make a request, use our <Link className="link" to="/contact">contact form</Link>
        {site.email ? <> or write to <a className="link" href={`mailto:${site.email}`}>{site.email}</a></> : null}. We may need to confirm your identity first.
      </p>

      <h2>9. Children</h2>
      <p>This website is intended for adults. We do not knowingly collect personal information from children under 18 without a parent or guardian&rsquo;s involvement.</p>

      <h2>10. Changes to this policy</h2>
      <p>We may update this policy from time to time. The &ldquo;last updated&rdquo; date above shows when it last changed, and we will highlight significant changes on the website.</p>

      <h2>11. Contact</h2>
      <p>{site.legalName}, Nehru Place, New Delhi, India. <Link className="link" to="/contact">Contact us</Link>.</p>
    </div>
  );
}
