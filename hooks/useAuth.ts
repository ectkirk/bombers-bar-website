import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { authApi } from '@/lib/api/auth';

export function useAuth() {
  const { user, isAuthenticated, isLoading, setUser, setLoading, logout, hasRole, hasAnyRole } =
    useAuthStore();

  const { data, isLoading: isVerifying } = useQuery({
    queryKey: ['auth', 'verify'],
    queryFn: async () => {
      try {
        return await authApi.verify();
      } catch (err) {
        if (err && typeof err === 'object' && 'status' in err && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (data?.user) {
      setUser(data.user);
    } else if (!isVerifying) {
      setUser(null);
    }
    setLoading(isVerifying);
  }, [data, isVerifying, setUser, setLoading]);

  return {
    user,
    isAuthenticated,
    isLoading: isLoading || isVerifying,
    hasRole,
    hasAnyRole,
    login: authApi.login,
    logout: async () => {
      await authApi.logout();
      logout();
    },
  };
}
