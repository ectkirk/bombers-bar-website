'use client';

import { ReactNode } from 'react';
import Image from 'next/image';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/Card';
import type { UserRole } from '@/types';

interface RequireAuthProps {
  children: ReactNode;
  requireFCRole?: boolean;
  requiredRoles?: UserRole[];
}

export function RequireAuth({ children, requireFCRole = false, requiredRoles }: RequireAuthProps) {
  const { user, isAuthenticated, isLoading, hasAnyRole } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="mt-4 text-foreground-muted">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <div className="text-center p-8">
            <h1 className="text-2xl font-bold text-foreground mb-4">Authentication Required</h1>
            <p className="text-foreground-muted mb-6">Please log in to continue.</p>
            <Image
              src="https://web.ccpgamescdn.com/eveonlineassets/developers/eve-sso-login-white-large.png"
              alt="Login with EVE Online"
              width={270}
              height={45}
              onClick={() => {
                const returnUrl = encodeURIComponent(window.location.pathname);
                window.location.href = `/api/auth/login?return_url=${returnUrl}`;
              }}
              className="cursor-pointer hover:opacity-80 transition-opacity mx-auto"
            />
          </div>
        </Card>
      </div>
    );
  }

  if (requireFCRole || requiredRoles) {
    let hasAccess = false;

    if (requireFCRole) {
      hasAccess = !!(user && user.roles.length > 1);
    } else if (requiredRoles) {
      hasAccess = hasAnyRole(requiredRoles);
    }

    if (!hasAccess) {
      return (
        <div className="flex min-h-screen items-center justify-center px-4">
          <Card className="max-w-md w-full">
            <div className="text-center p-8">
              <h1 className="text-2xl font-bold text-foreground mb-4">Access Denied</h1>
              <p className="text-foreground-muted mb-6">
                You do not have permission to access this page.
              </p>
              <button
                onClick={() => (window.location.href = '/')}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
              >
                Go Home
              </button>
            </div>
          </Card>
        </div>
      );
    }
  }

  return <>{children}</>;
}
