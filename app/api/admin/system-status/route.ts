import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { testConnection, clearIdleConnections } from '@/lib/queries/system';
import { handleRouteError } from '@/lib/api/errorHandler';

export const GET = withAuth(
  async () => {
    try {
      const isConnected = await testConnection();

      const databaseStatus = {
        isConnected,
        orm: 'pg',
      };

      return NextResponse.json({
        success: true,
        database: databaseStatus,
        timestamp: new Date().toISOString(),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to fetch system status');
    }
  },
  { permission: (user) => user.roles.includes('admin') }
);

export const POST = withAuth(
  async (request) => {
    try {
      const body = await request.json();
      const { action } = body;

      if (action === 'clear_idle') {
        await clearIdleConnections();

        return NextResponse.json({
          success: true,
          message: 'Cleared idle connections',
          timestamp: new Date().toISOString(),
        });
      }

      return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to perform system action');
    }
  },
  { permission: (user) => user.roles.includes('admin') }
);
