'use client';

import Link from 'next/link';
import Image from 'next/image';
import { LogOut } from 'lucide-react';
import { ABOUT_ITEMS, RESOURCE_ITEMS } from './DesktopNav';
import type { NavItem } from '@/types/api';

interface MobileNavProps {
  isAuthenticated: boolean;
  user: {
    character_id: number;
    character_name: string;
    corporation_name?: string;
    roles: string[];
  } | null;
  visibleNavItems: NavItem[];
  onClose: () => void;
  logout: () => void;
}

export function MobileNav({
  isAuthenticated,
  user,
  visibleNavItems,
  onClose,
  logout,
}: MobileNavProps) {
  return (
    <div className="md:hidden border-t border-border bg-background-secondary">
      <nav className="px-4 py-3 space-y-1">
        <Link
          href="/"
          onClick={onClose}
          className="block rounded-md px-3 py-2 text-base font-medium text-foreground hover:bg-background-tertiary transition-colors"
        >
          Home
        </Link>

        <div className="mb-2">
          <p className="px-3 py-2 text-xs font-semibold text-foreground-muted uppercase">
            About
          </p>
          {ABOUT_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className="block rounded-md px-3 py-2 text-base font-medium text-foreground hover:bg-background-tertiary transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="mb-2">
          <p className="px-3 py-2 text-xs font-semibold text-foreground-muted uppercase">
            Resources
          </p>
          {RESOURCE_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className="block rounded-md px-3 py-2 text-base font-medium text-foreground hover:bg-background-tertiary transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>

        {isAuthenticated && visibleNavItems.length > 0 && (
          <div className="border-t border-border pt-2">
            {visibleNavItems.map((item) => {
              if (item.children) {
                return (
                  <div key={item.label}>
                    <p className="px-3 py-2 text-xs font-semibold text-foreground-muted uppercase">
                      {item.label}
                    </p>
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href!}
                        onClick={onClose}
                        className="block rounded-md px-3 py-2 text-base font-medium text-foreground hover:bg-background-tertiary transition-colors"
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href!}
                  onClick={onClose}
                  className="block rounded-md px-3 py-2 text-base font-medium text-foreground hover:bg-background-tertiary transition-colors"
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      {isAuthenticated && user && (
        <div className="border-t border-border px-4 py-3">
          <div className="mb-2 flex items-center space-x-2">
            <Image
              src={`https://images.evetech.net/characters/${user.character_id}/portrait?size=32`}
              alt={user.character_name}
              width={32}
              height={32}
              className="h-8 w-8 rounded-full"
            />
            <div>
              <p className="text-sm font-medium text-foreground">{user.character_name}</p>
              <p className="text-xs text-foreground-muted">{user.corporation_name}</p>
            </div>
          </div>

          {user.roles.includes('admin') && (
            <Link
              href="/system"
              onClick={onClose}
              className="flex w-full items-center space-x-2 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-background-tertiary transition-colors mb-2"
            >
              System
            </Link>
          )}

          <button
            onClick={() => {
              onClose();
              logout();
            }}
            className="flex w-full items-center space-x-2 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-background-tertiary transition-colors"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      )}

      {!isAuthenticated && (
        <div className="border-t border-border px-4 py-3">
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
    </div>
  );
}
