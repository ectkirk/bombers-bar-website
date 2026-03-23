'use client';

import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import type { NavItem } from '@/types/api';

export const RESOURCE_ITEMS = [
  { label: 'Documents & Guides', href: '/resources' },
  { label: 'FC Feedback Form', href: '/fc-feedback' },
  { label: 'FC Application Form', href: '/fc-application' },
  { label: 'Bombing Intel Form', href: '/bombing-intel' },
  { label: 'Customer Satisfaction Survey', href: '/customer-satisfaction-survey' },
];

export const ABOUT_ITEMS = [
  { label: 'About Bombers Bar', href: '/about' },
  { label: 'How to Join', href: '/about#how-to-join' },
  { label: 'Reasons to Join', href: '/about#reasons-to-join' },
  { label: "O'bombercare (SRP)", href: '/about#obombercare' },
  { label: 'Video Resources', href: '/about#video-resources' },
  { label: 'Common Terminology', href: '/about#terminology' },
  { label: 'FAQ', href: '/about#faq' },
];

interface DesktopNavProps {
  isAuthenticated: boolean;
  visibleNavItems: NavItem[];
  aboutMenuOpen: boolean;
  setAboutMenuOpen: (open: boolean) => void;
  aboutMenuRef: React.RefObject<HTMLDivElement | null>;
  resourcesMenuOpen: boolean;
  setResourcesMenuOpen: (open: boolean) => void;
  resourcesMenuRef: React.RefObject<HTMLDivElement | null>;
  navDropdownOpen: string | null;
  setNavDropdownOpen: (label: string | null) => void;
  navDropdownRefs: React.RefObject<{ [key: string]: HTMLDivElement | null }>;
}

export function DesktopNav({
  isAuthenticated,
  visibleNavItems,
  aboutMenuOpen,
  setAboutMenuOpen,
  aboutMenuRef,
  resourcesMenuOpen,
  setResourcesMenuOpen,
  resourcesMenuRef,
  navDropdownOpen,
  setNavDropdownOpen,
  navDropdownRefs,
}: DesktopNavProps) {
  return (
    <nav className="hidden md:flex md:items-center md:space-x-1">
      <Link
        href="/"
        className="rounded-md px-3 py-2 text-sm font-medium text-foreground-muted hover:bg-background-secondary hover:text-foreground transition-colors"
      >
        Home
      </Link>

      <div className="relative" ref={aboutMenuRef}>
        <button
          onClick={() => setAboutMenuOpen(!aboutMenuOpen)}
          className="rounded-md px-3 py-2 text-sm font-medium text-foreground-muted hover:bg-background-secondary hover:text-foreground transition-colors flex items-center space-x-1"
        >
          <span>About</span>
          <ChevronDown size={16} />
        </button>

        {aboutMenuOpen && (
          <div className="absolute left-0 mt-2 w-56 rounded-md bg-card-bg border border-card-border shadow-lg z-20">
            {ABOUT_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setAboutMenuOpen(false)}
                className="block px-4 py-2 text-sm text-foreground hover:bg-background-secondary transition-colors first:rounded-t-md last:rounded-b-md"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="relative" ref={resourcesMenuRef}>
        <button
          onClick={() => setResourcesMenuOpen(!resourcesMenuOpen)}
          className="rounded-md px-3 py-2 text-sm font-medium text-foreground-muted hover:bg-background-secondary hover:text-foreground transition-colors flex items-center space-x-1"
        >
          <span>Resources</span>
          <ChevronDown size={16} />
        </button>

        {resourcesMenuOpen && (
          <div className="absolute left-0 mt-2 w-48 rounded-md bg-card-bg border border-card-border shadow-lg z-20">
            {RESOURCE_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setResourcesMenuOpen(false)}
                className="block px-4 py-2 text-sm text-foreground hover:bg-background-secondary transition-colors first:rounded-t-md last:rounded-b-md"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {isAuthenticated &&
        visibleNavItems.map((item) => {
          if (item.children) {
            return (
              <div
                key={item.label}
                className="relative"
                ref={(el) => {
                  navDropdownRefs.current[item.label] = el;
                }}
              >
                <button
                  onClick={() =>
                    setNavDropdownOpen(navDropdownOpen === item.label ? null : item.label)
                  }
                  className="rounded-md px-3 py-2 text-sm font-medium text-foreground-muted hover:bg-background-secondary hover:text-foreground transition-colors flex items-center space-x-1"
                >
                  <span>{item.label}</span>
                  <ChevronDown size={16} />
                </button>

                {navDropdownOpen === item.label && (
                  <div className="absolute left-0 mt-2 w-48 rounded-md bg-card-bg border border-card-border shadow-lg z-20">
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href!}
                        onClick={() => setNavDropdownOpen(null)}
                        className="block px-4 py-2 text-sm text-foreground hover:bg-background-secondary transition-colors first:rounded-t-md last:rounded-b-md"
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href!}
              className="rounded-md px-3 py-2 text-sm font-medium text-foreground-muted hover:bg-background-secondary hover:text-foreground transition-colors"
            >
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}
