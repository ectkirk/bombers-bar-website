import { esiGet, getCompatibilityDateSync } from './core';
import { logger } from '../utils/logger';
import { MS_PER_MINUTE } from '@/lib/constants/time';
import type { ESIMetaStatus, ESIRouteStatus } from '@/types/esi';

const CRITICAL_ROUTES = [
  { method: 'GET', path: '/characters/{character_id}/mail' },
  { method: 'POST', path: '/characters/{character_id}/mail' },
  { method: 'GET', path: '/characters/{character_id}/mail/{mail_id}' },
  { method: 'POST', path: '/universe/names' },
  { method: 'GET', path: '/corporations/{corporation_id}/wallets/{division}/journal' },
];

const cachedStatus: {
  data: ESIMetaStatus | null;
  lastFetched: number | null;
  cacheDuration: number;
} = {
  data: null,
  lastFetched: null,
  cacheDuration: MS_PER_MINUTE,
};

export async function getESIStatus(forceRefresh: boolean = false): Promise<ESIMetaStatus | null> {
  const now = Date.now();

  if (
    !forceRefresh &&
    cachedStatus.data &&
    cachedStatus.lastFetched !== null &&
    now - cachedStatus.lastFetched < cachedStatus.cacheDuration
  ) {
    return cachedStatus.data;
  }

  try {
    const url = 'https://esi.evetech.net/meta/status';
    const status = await esiGet<ESIMetaStatus>(url);

    cachedStatus.data = status;
    cachedStatus.lastFetched = now;

    return status;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.warn('Failed to fetch ESI status', { module: 'ESI', error: error.message });

    if (cachedStatus.data) {
      return cachedStatus.data;
    }

    return null;
  }
}

export async function checkESIHealth() {
  const statusData = await getESIStatus();

  const result: {
    healthy: boolean;
    issues: string[];
    warnings: string[];
  } = {
    healthy: true,
    issues: [],
    warnings: [],
  };

  if (!statusData || !statusData.routes || statusData.routes.length === 0) {
    result.healthy = false;
    result.issues.push('Unable to fetch ESI status - assuming unhealthy');
    return result;
  }

  for (const criticalRoute of CRITICAL_ROUTES) {
    const routeStatus = statusData.routes.find(
      (r: ESIRouteStatus) => r.method === criticalRoute.method && r.route === criticalRoute.path
    );

    if (!routeStatus) {
      continue;
    }

    const statusValue = routeStatus.status.toLowerCase();
    const routeLabel = `${criticalRoute.method} ${criticalRoute.path}`;

    if (statusValue === 'down') {
      result.healthy = false;
      result.issues.push(`Critical route DOWN: ${routeLabel}`);
    } else if (statusValue === 'recovering') {
      result.healthy = false;
      result.issues.push(`Critical route RECOVERING: ${routeLabel}`);
    } else if (statusValue === 'degraded') {
      result.warnings.push(`Critical route DEGRADED (may be slow): ${routeLabel}`);
    }
  }

  return result;
}

export async function getCompatibilityDate() {
  return getCompatibilityDateSync();
}

export async function isMailProcessingSafe() {
  const health = await checkESIHealth();

  if (!health.healthy) {
    logger.warn('Mail processing UNSAFE', { module: 'ESI', issues: health.issues });
    return false;
  }

  if (health.warnings.length > 0) {
    logger.info('Mail processing may be slow', { module: 'ESI', warnings: health.warnings });
  }

  return true;
}

export async function getHealthSummary() {
  const health = await checkESIHealth();
  const statusData = await getESIStatus();

  let overallStatus = 'OK';
  let message = 'All critical ESI routes operational';

  if (!health.healthy) {
    overallStatus = 'DOWN';
    message = `Critical issues detected: ${health.issues.join(', ')}`;
  } else if (health.warnings.length > 0) {
    overallStatus = 'DEGRADED';
    message = `Some routes degraded: ${health.warnings.join(', ')}`;
  }

  const routes = CRITICAL_ROUTES.map((criticalRoute) => {
    const routeStatus = statusData?.routes?.find(
      (r: ESIRouteStatus) => r.method === criticalRoute.method && r.route === criticalRoute.path
    );

    return {
      route: `${criticalRoute.method} ${criticalRoute.path}`,
      status: routeStatus?.status?.toLowerCase() || 'unknown',
    };
  });

  return {
    status: overallStatus,
    message,
    routes,
    lastChecked: cachedStatus.lastFetched ? new Date(cachedStatus.lastFetched).toISOString() : null,
  };
}
