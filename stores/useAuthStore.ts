import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import type { AuthState } from '@/types/api';

export const useAuthStore = create<AuthState>()(
  devtools(
    persist(
      (set, get) => ({
        user: null,
        isAuthenticated: false,
        isLoading: true,

        setUser: (user) =>
          set({
            user,
            isAuthenticated: !!user,
            isLoading: false,
          }),

        setLoading: (loading) =>
          set({
            isLoading: loading,
          }),

        logout: () =>
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
          }),

        hasRole: (role) => {
          const { user } = get();
          if (!user) return false;

          if (Array.isArray(role)) {
            return role.some((r) => user.roles.includes(r));
          }

          return user.roles.includes(role);
        },

        hasAnyRole: (roles) => {
          const { user } = get();
          if (!user) return false;

          return roles.some((role) => user.roles.includes(role));
        },
      }),
      {
        name: 'auth-storage',
        partialize: (state) => ({
          user: state.user,
          isAuthenticated: state.isAuthenticated,
        }),
      }
    )
  )
);
