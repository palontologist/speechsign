'use client';

import { useRef, useState } from 'react';

const links = [
  { href: '#live-translation', label: 'Live relay' },
  { href: '#transcript-to-sign', label: 'Transcript → sign' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#found-34', label: 'Found 34' },
];

export default function MarketingNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#08090a]/85 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
        <a
          href="#top"
          onClick={closeMenu}
          className="flex min-h-11 items-center gap-2.5 rounded-sm text-fg"
          aria-label="SpeechSign home"
        >
          <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#e5e5e6] text-[#08090a]">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
              <path d="M7 5v14M12 3v18M17 6v12M3 9v6M21 9v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.03em]">speechsign</span>
        </a>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="min-h-11 rounded-md px-3.5 py-3 text-[13px] font-medium text-fg-2 transition-colors hover:bg-white/[0.05] hover:text-fg"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#live-translation"
            onClick={closeMenu}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#e5e5e6] px-4 text-[13px] font-semibold text-[#08090a] transition-colors hover:bg-white sm:px-5"
          >
            Try live relay
            <span aria-hidden="true">↗</span>
          </a>
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
            className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-fg transition-colors hover:bg-white/[0.06] lg:hidden"
          >
            {menuOpen ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              closeMenu();
              menuButtonRef.current?.focus();
            }
          }}
          className="border-t border-white/[0.07] px-5 py-3 lg:hidden"
        >
          <div className="mx-auto grid max-w-7xl gap-1 sm:px-3">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={closeMenu}
                className="flex min-h-12 items-center rounded-md px-3 text-sm font-medium text-fg-2 transition-colors hover:bg-white/[0.05] hover:text-fg"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
