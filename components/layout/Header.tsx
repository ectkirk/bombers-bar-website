'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { NAV_ITEMS } from '@/lib/constants/index';
import { Menu, X } from 'lucide-react';
import { DesktopNav } from './DesktopNav';
import { MobileNav } from './MobileNav';
import { UserMenu } from './UserMenu';

export function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [resourcesMenuOpen, setResourcesMenuOpen] = useState(false);
  const [aboutMenuOpen, setAboutMenuOpen] = useState(false);
  const [navDropdownOpen, setNavDropdownOpen] = useState<string | null>(null);

  const resourcesMenuRef = useRef<HTMLDivElement>(null);
  const aboutMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const navDropdownRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (resourcesMenuRef.current && !resourcesMenuRef.current.contains(event.target as Node)) {
        setResourcesMenuOpen(false);
      }

      if (aboutMenuRef.current && !aboutMenuRef.current.contains(event.target as Node)) {
        setAboutMenuOpen(false);
      }

      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }

      if (navDropdownOpen) {
        const dropdownRef = navDropdownRefs.current[navDropdownOpen];
        if (dropdownRef && !dropdownRef.contains(event.target as Node)) {
          setNavDropdownOpen(null);
        }
      }
    }

    if (resourcesMenuOpen || aboutMenuOpen || userMenuOpen || navDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [resourcesMenuOpen, aboutMenuOpen, userMenuOpen, navDropdownOpen]);

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (!item.roles) return true;
    return user?.roles.some((role) => item.roles?.includes(role));
  })
    .map((item) => {
      if (item.children) {
        const visibleChildren = item.children.filter((child) => {
          if (!child.roles) return true;
          return user?.roles.some((role) => child.roles?.includes(role));
        });
        return { ...item, children: visibleChildren };
      }
      return item;
    })
    .filter((item) => {
      if (item.children) {
        return item.children.length > 0;
      }
      return true;
    });

  return (
    <header className="sticky top-0 z-40 w-full border-b border-header-border bg-header-bg backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center">
            <Link href="/" className="flex items-center space-x-2">
              <Image
                src="/logo.png"
                alt="Bombers Bar"
                width={40}
                height={40}
                className="h-10 w-10"
              />
              <span className="text-xl font-bold text-foreground">Bombers Bar</span>
            </Link>
          </div>

          <DesktopNav
            isAuthenticated={isAuthenticated}
            visibleNavItems={visibleNavItems}
            aboutMenuOpen={aboutMenuOpen}
            setAboutMenuOpen={setAboutMenuOpen}
            aboutMenuRef={aboutMenuRef}
            resourcesMenuOpen={resourcesMenuOpen}
            setResourcesMenuOpen={setResourcesMenuOpen}
            resourcesMenuRef={resourcesMenuRef}
            navDropdownOpen={navDropdownOpen}
            setNavDropdownOpen={setNavDropdownOpen}
            navDropdownRefs={navDropdownRefs}
          />

          {isAuthenticated && user ? (
            <UserMenu
              user={user}
              userMenuOpen={userMenuOpen}
              setUserMenuOpen={setUserMenuOpen}
              userMenuRef={userMenuRef}
              logout={logout}
            />
          ) : (
            <div className="hidden md:block">
              <Image
                src="https://web.ccpgamescdn.com/eveonlineassets/developers/eve-sso-login-white-large.png"
                alt="Login with EVE Online"
                width={270}
                height={45}
                onClick={() => {
                  const returnUrl = encodeURIComponent(window.location.pathname);
                  window.location.href = `/api/auth/login?return_url=${returnUrl}`;
                }}
                className="cursor-pointer hover:opacity-80 transition-opacity"
              />
            </div>
          )}

          <div className="md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="rounded-md p-2 text-foreground hover:bg-background-secondary transition-colors"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <MobileNav
          isAuthenticated={isAuthenticated}
          user={user}
          visibleNavItems={visibleNavItems}
          onClose={() => setMobileMenuOpen(false)}
          logout={logout}
        />
      )}
    </header>
  );
}
