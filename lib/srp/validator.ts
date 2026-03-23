import { parseKillmailFromText } from '../killmail/parser';
import { isApprovedShip, getPayoutAmount, getShipInfo } from './shipTypes';
import type { ValidationResult, ShipsMap } from '@/types/srp';

export async function validateSRPRequest(
  mailBody: string,
  approvedShipsMap: ShipsMap
): Promise<ValidationResult> {
  const result: ValidationResult = {
    valid: false,
    errors: [],
    warnings: [],
    killmail_data: null,
    ship_info: null,
    payout_amount: 0,
    requires_fc_approval: false,
  };

  try {
    let killmailResult;
    try {
      killmailResult = await parseKillmailFromText(mailBody);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      result.errors.push(`Failed to parse killmail: ${errorMessage}`);
      return result;
    }

    result.killmail_data = killmailResult.parsed;

    const shipTypeId = killmailResult.parsed.victim_ship_type_id;
    if (!isApprovedShip(shipTypeId, approvedShipsMap)) {
      result.errors.push(`Ship type ${shipTypeId} is not approved for O'Bomber-care`);
      return result;
    }

    const shipInfo = getShipInfo(shipTypeId, approvedShipsMap);
    result.ship_info = shipInfo;

    const payoutAmount = getPayoutAmount(shipTypeId, approvedShipsMap, killmailResult.is_polarized);
    result.payout_amount = payoutAmount || 0;

    if (shipInfo?.fc_discretion) {
      result.requires_fc_approval = true;
      result.warnings.push('This ship type requires FC discretion for approval');
    }

    if (killmailResult.is_polarized) {
      result.is_polarized = true;
      result.warnings.push('Polarized fit detected - higher payout applied');

      if (killmailResult.polarized_warning) {
        result.warnings.push(killmailResult.polarized_warning);
      }
    }

    result.valid = true;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    result.errors.push(`Unexpected validation error: ${errorMessage}`);
  }

  return result;
}
