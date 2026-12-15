import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LabLogoMark, MenuIcon } from '../ui/Icons.jsx';
import { SUPPORTED_LOCALES, useI18n } from '../../i18n/index.js';

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { locale, setLocale, t } = useI18n();

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="site-brand" onClick={closeMenu}>
          <LabLogoMark className="site-brand__mark" />
          <span className="site-brand__name">Virtual Science Lab</span>
          <span className="site-brand__tag">BETA</span>
        </Link>

        <nav
          id="primary-nav"
          aria-label={t('nav.ariaLabel')}
          className={`site-nav ${menuOpen ? 'is-open' : ''}`}
        >
          <ul className="site-nav__list">
            <li>
              <NavLink
                to="/"
                end
                className={({ isActive }) => `site-nav__link ${isActive ? 'is-active' : ''}`}
                onClick={closeMenu}
              >
                {t('nav.home')}
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/labs"
                end
                className={({ isActive }) => `site-nav__link ${isActive ? 'is-active' : ''}`}
                onClick={closeMenu}
              >
                {t('nav.labs')}
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/labs/physics"
                className={({ isActive }) => `site-nav__link ${isActive ? 'is-active' : ''}`}
                onClick={closeMenu}
              >
                {t('nav.physicsLab')}
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/reports"
                className={({ isActive }) => `site-nav__link ${isActive ? 'is-active' : ''}`}
                onClick={closeMenu}
              >
                {t('nav.reports')}
              </NavLink>
            </li>
          </ul>
        </nav>

        <div className="site-header__actions">
          <div className="lang-switcher" role="group" aria-label={t('common.languageLabel')}>
            {SUPPORTED_LOCALES.map((code) => (
              <button
                key={code}
                type="button"
                className={`lang-switcher__btn ${locale === code ? 'is-active' : ''}`}
                aria-pressed={locale === code}
                onClick={() => setLocale(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="header-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-nav"
            aria-label={menuOpen ? t('common.closeMenu') : t('common.openMenu')}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <MenuIcon />
          </button>
        </div>
      </div>
    </header>
  );
}
