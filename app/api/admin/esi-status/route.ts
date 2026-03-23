import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { getESIStatus, getCompatibilityDateSync } from '@/lib/esi';
import { handleRouteError } from '@/lib/api/errorHandler';

const CRITICAL_ROUTES = [
  { method: 'GET', path: '/characters/{character_id}/mail' },
  { method: 'POST', path: '/characters/{character_id}/mail' },
  { method: 'GET', path: '/characters/{character_id}/mail/{mail_id}' },
  { method: 'POST', path: '/universe/names' },
  { method: 'GET', path: '/corporations/{corporation_id}/wallets/{division}/journal' },
];

export const GET = withAuth(
  async () => {
    try {
      const statusData = (await getESIStatus()) as { routes?: unknown[] } | null;
      const compatDate = getCompatibilityDateSync();

      if (!statusData || !statusData.routes || !Array.isArray(statusData.routes)) {
        return NextResponse.json({
          success: true,
          esi_status: 'UNHEALTHY',
          message: 'Unable to fetch ESI status',
          compatibility_date: compatDate,
          critical_routes: [],
          last_checked: null,
        });
      }

      const criticalRouteStatus = CRITICAL_ROUTES.map((criticalRoute) => {
        const routeStatus = (statusData.routes || []).find((r: unknown) => {
          if (typeof r !== 'object' || r === null) return false;
          const route = r as { method?: string; path?: string; status?: string };
          return route.method === criticalRoute.method && route.path === criticalRoute.path;
        }) as { method?: string; path?: string; status?: string } | undefined;

        return {
          route: `${criticalRoute.method} ${criticalRoute.path}`,
          status: routeStatus?.status?.toLowerCase() || 'unknown',
        };
      });

      let overallStatus = 'OK';
      let message = 'All critical ESI routes operational';

      const downRoutes = criticalRouteStatus.filter((r) => r.status === 'down');
      const degradedRoutes = criticalRouteStatus.filter((r) => r.status === 'degraded');

      if (downRoutes.length > 0) {
        overallStatus = 'DOWN';
        message = `Critical routes unavailable: ${downRoutes.map((r) => r.route).join(', ')}`;
      } else if (degradedRoutes.length > 0) {
        overallStatus = 'DEGRADED';
        message = `Some routes degraded: ${degradedRoutes.map((r) => r.route).join(', ')}`;
      }

      return NextResponse.json({
        success: true,
        esi_status: overallStatus,
        message,
        compatibility_date: compatDate,
        critical_routes: criticalRouteStatus,
        last_checked: new Date().toISOString(),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to fetch ESI status');
    }
  },
  { permission: (user) => user.roles.includes('admin') }
);
