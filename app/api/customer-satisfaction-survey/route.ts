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
    const { customer_name, ship_type, customer_type, services, satisfaction, recommend } = body;

    if (
      !customer_name ||
      !ship_type ||
      !customer_type ||
      !services ||
      services.length === 0 ||
      !satisfaction ||
      !recommend
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields',
        },
        { status: 400 }
      );
    }

    const descriptionLines = [
      `**Customer Name:** ${customer_name}`,
      `**Ship Type:** ${ship_type}`,
      `**Customer Type:** ${customer_type}`,
      `**Satisfaction Level:** ${satisfaction}`,
      `**Would Recommend:** ${recommend}`,
      '',
      '**Services Enjoyed:**',
    ];

    services.forEach((service: string) => {
      descriptionLines.push(`• ${service}`);
    });

    if (body.improvements && body.improvements.trim()) {
      descriptionLines.push('');
      descriptionLines.push('**Improvement Suggestions:**');
      descriptionLines.push(body.improvements.substring(0, 1024));
    }

    if (body.additional_feedback && body.additional_feedback.trim()) {
      descriptionLines.push('');
      descriptionLines.push('**Additional Feedback:**');
      descriptionLines.push(body.additional_feedback.substring(0, 1024));
    }

    const embed = {
      title: 'New Customer Satisfaction Survey',
      description: descriptionLines.join('\n').substring(0, 4096), // Discord limit
      color: 0x22c55e, // Green color
      timestamp: new Date().toISOString(),
    };

    const webhookUrl = process.env.DISCORD_CUSTOMER_SURVEY_WEBHOOK_URL;

    if (!webhookUrl) {
      logger.error('DISCORD_CUSTOMER_SURVEY_WEBHOOK_URL not configured', undefined, {
        module: 'SURVEY',
      });
      return NextResponse.json(
        {
          success: false,
          error: 'Survey system not configured',
        },
        { status: 500 }
      );
    }

    const result = await postToDiscord(webhookUrl, embed);

    if (!result.success) {
      logger.error('Discord webhook error', undefined, {
        module: 'SURVEY',
        error: result.error,
      });
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to submit survey',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Survey submitted successfully',
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to process survey', 'SURVEY');
  }
}
