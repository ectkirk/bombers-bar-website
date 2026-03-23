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
    const { target_location, timer_date, timer_time, target_description } = body;

    if (!target_location || !timer_date || !timer_time || !target_description) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields',
        },
        { status: 400 }
      );
    }

    const descriptionLines = [
      `**Submitted By:** ${session.character_name}`,
      `**Character ID:** ${session.character_id}`,
      `**Target Location:** ${target_location}`,
      `**Timer Date:** ${timer_date}`,
      `**Timer Time (EVE):** ${timer_time}`,
      `**Affiliation:** ${body.affiliation || 'Not specified'}`,
      ``,
      `**Target Description:**`,
      target_description.substring(0, 1024),
    ];

    if (body.expected_doctrines && body.expected_doctrines.trim()) {
      descriptionLines.push('');
      descriptionLines.push('**Expected Doctrines:**');
      descriptionLines.push(body.expected_doctrines.substring(0, 1024));
    }

    if (body.battle_report && body.battle_report.trim()) {
      descriptionLines.push('');
      descriptionLines.push('**Battle Report Link:**');
      descriptionLines.push(body.battle_report.substring(0, 1024));
    }

    if (body.contact_info && body.contact_info.trim()) {
      descriptionLines.push('');
      descriptionLines.push('**Contact Info (Confidential):**');
      descriptionLines.push(body.contact_info.substring(0, 1024));
    }

    if (body.additional_info && body.additional_info.trim()) {
      descriptionLines.push('');
      descriptionLines.push('**Additional Information:**');
      descriptionLines.push(body.additional_info.substring(0, 1024));
    }

    const embed = {
      title: 'New Bombing Intel',
      description: descriptionLines.join('\n').substring(0, 4096), // Discord limit
      color: 0xef4444, // Red color for intel
      timestamp: new Date().toISOString(),
      footer: {
        text: `Submitted via ${session.character_name}`,
      },
    };

    const webhookUrl = process.env.DISCORD_INTEL_WEBHOOK_URL;

    if (!webhookUrl) {
      logger.error('DISCORD_INTEL_WEBHOOK_URL not configured', undefined, { module: 'INTEL' });
      return NextResponse.json(
        {
          success: false,
          error: 'Intel system not configured',
        },
        { status: 500 }
      );
    }

    const result = await postToDiscord(webhookUrl, embed);

    if (!result.success) {
      logger.error('Discord webhook error', undefined, {
        module: 'INTEL',
        error: result.error,
      });
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to submit intel',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Intel submitted successfully',
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to process intel', 'INTEL');
  }
}
