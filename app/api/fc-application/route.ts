import { NextRequest, NextResponse } from 'next/server';
import { getPublicSession } from '@/lib/auth/session';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import { postToDiscord } from '@/lib/discord/webhook';

export async function POST(request: NextRequest) {
  try {
    const session = await getPublicSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication required',
        },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      main_character,
      prior_fc_experience,
      blops_experience,
      hunter_experience,
      bridge_experience,
      roller_experience,
      familiar_fleet_types,
      fleet_types,
      timezones,
      bb_duration,
      motivation,
    } = body;

    if (
      !main_character ||
      !prior_fc_experience ||
      !blops_experience ||
      !hunter_experience ||
      !bridge_experience ||
      !roller_experience ||
      !familiar_fleet_types ||
      !fleet_types ||
      !timezones ||
      !bb_duration ||
      !motivation
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields',
        },
        { status: 400 }
      );
    }

    const description = [
      `**Applicant Character:** ${session.character_name}`,
      `**Character ID:** ${session.character_id}`,
      `**Main Character (Self-Reported):** ${main_character}`,
      `**Discord Name:** ${body.discord_name || 'Same as main'}`,
      ``,
      `**BLOPS Experience:** ${blops_experience}`,
      `**Hunter Experience:** ${hunter_experience}`,
      `**Bridge Experience:** ${bridge_experience}`,
      `**Roller Experience:** ${roller_experience}`,
      `**Familiar with Fleet Types:** ${familiar_fleet_types}`,
      `**Time with BB:** ${bb_duration}`,
      `**Preferred Timezones:** ${timezones}`,
      ``,
      `**Prior FC Experience:**`,
      prior_fc_experience.substring(0, 1024),
      ``,
      `**Desired Fleet Types:**`,
      fleet_types.substring(0, 1024),
      ``,
      `**Motivation:**`,
      motivation.substring(0, 1024),
    ].join('\n');

    const embed = {
      title: 'New FC Application',
      description: description.substring(0, 4096), // Discord limit
      color: 0x22c55e, // Green color for applications
      timestamp: new Date().toISOString(),
      footer: {
        text: `Applied via ${session.character_name}`,
      },
    };

    const webhookUrl = process.env.DISCORD_FC_APPLICATION_WEBHOOK_URL;

    if (!webhookUrl) {
      logger.error('DISCORD_FC_APPLICATION_WEBHOOK_URL not configured', undefined, {
        module: 'FC',
      });
      return NextResponse.json(
        {
          success: false,
          error: 'Application system not configured',
        },
        { status: 500 }
      );
    }

    const result = await postToDiscord(webhookUrl, embed);

    if (!result.success) {
      logger.error('Discord webhook error', undefined, {
        module: 'FC',
        error: result.error,
      });
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to submit application',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Application submitted successfully',
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to process application', 'FC');
  }
}
