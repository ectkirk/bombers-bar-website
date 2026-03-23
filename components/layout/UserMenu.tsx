'use client';

import Link from 'next/link';
import Image from 'next/image';
import { LogOut, ChevronDown } from 'lucide-react';

interface UserMenuProps {
  user: {
    character_id: number;
    character_name: string;
    roles: string[];
  };
  userMenuOpen: boolean;
  setUserMenuOpen: (open: boolean) => void;
  userMenuRef: React.RefObject<HTMLDivElement | null>;
  logout: () => void;
}

export function UserMenu({
  user,
  userMenuOpen,
  setUserMenuOpen,
  userMenuRef,
  logout,
}: UserMenuProps) {
  return (
    <div className="hidden md:flex md:items-center md:space-x-2">
      <div className="relative" ref={userMenuRef}>
        <button
          onClick={() => setUserMenuOpen(!userMenuOpen)}
          className="flex items-center space-x-2 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-background-secondary transition-colors"
        >
          <Image
            src={`https://images.evetech.net/characters/${user.character_id}/portrait?size=32`}
            alt={user.character_name}
            width={24}
            height={24}
            className="h-6 w-6 rounded-full"
          />
          <span>{user.character_name}</span>
          <ChevronDown size={16} />
        </button>

        {userMenuOpen && (
          <div className="absolute right-0 mt-2 w-48 rounded-md bg-card-bg border border-card-border shadow-lg z-20">
            {user.roles.includes('admin') && (
              <Link
                href="/system"
                onClick={() => setUserMenuOpen(false)}
                className="block px-4 py-2 text-sm text-foreground hover:bg-background-secondary transition-colors rounded-t-md"
              >
                System
              </Link>
            )}
            <button
              onClick={logout}
              className="flex w-full items-center space-x-2 px-4 py-2 text-sm text-foreground hover:bg-background-secondary transition-colors rounded-b-md"
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
