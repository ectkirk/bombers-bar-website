import { NextResponse } from 'next/server';
import { findActiveShipTypesPublic } from '@/lib/queries/srp';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function GET() {
  try {
    const shipTypes = await findActiveShipTypesPublic();

    const serializedShipTypes = shipTypes.map((ship) => ({
      ...ship,
      base_payout: Number(ship.base_payout),
      polarized_payout: ship.polarized_payout ? Number(ship.polarized_payout) : null,
    }));

    return NextResponse.json({
      success: true,
      ship_types: serializedShipTypes,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to load SRP configuration', 'PUBLIC');
  }
}
