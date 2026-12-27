import { CATEGORIES, DEMO_ACCOUNT, type CategoryId } from '../../shared/catalog';
import type { View } from '../types';
import { LogoMark } from './Logo';

interface FooterProps {
  onNavigate: (view: View) => void;
  onBrowseCategory: (category: CategoryId) => void;
}

export function Footer({ onNavigate, onBrowseCategory }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <button
            type="button"
            className="brand brand-footer"
            onClick={() => onNavigate('showroom')}
            aria-label="Second Spin — go to the showroom"
          >
            <LogoMark size={36} />
            <span className="brand-word" aria-hidden="true">
              Second Spin<span className="brand-dot">.</span>
            </span>
          </button>
          <p>
            Good things deserve a second spin. A 3D showroom for pre-loved furniture, fashion, tech and tiny
            treasures — listed by the people who loved them.
          </p>
          <p className="footer-demo">
            <strong>Demo market:</strong> checkout is simulated. No real payments are processed and nothing ships.
          </p>
        </div>

        <nav className="footer-col" aria-label="Market">
          <h2 className="footer-heading">Market</h2>
          <button type="button" onClick={() => onNavigate('showroom')}>
            3D showroom
          </button>
          <button type="button" onClick={() => onNavigate('browse')}>
            Browse all finds
          </button>
          <button type="button" onClick={() => onNavigate('sell')}>
            Sell a find
          </button>
          <button type="button" onClick={() => onNavigate('account')}>
            My stall
          </button>
        </nav>

        <nav className="footer-col" aria-label="Categories">
          <h2 className="footer-heading">Categories</h2>
          {CATEGORIES.map((category) => (
            <button key={category.id} type="button" onClick={() => onBrowseCategory(category.id)}>
              {category.label}
            </button>
          ))}
        </nav>

        <div className="footer-col footer-try">
          <h2 className="footer-heading">Try the demo</h2>
          <p>Peek inside a stall that&rsquo;s already stocked, or create an account and list something of your own.</p>
          <code className="footer-code">
            {DEMO_ACCOUNT.email}
            <br />
            {DEMO_ACCOUNT.password}
          </code>
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© 2026 Second Spin. Made for second chances.</span>
        <span className="footer-version" title="App version (from package.json)">
          v{__APP_VERSION__}
        </span>
        <span>Pre-loved only · No middlemen · No new stuff made</span>
      </div>
    </footer>
  );
}
