import { NextRequest, NextResponse } from 'next/server';
import { sendContactNotification } from '@/lib/notification-mail';
import { forwardLeadToAdmin } from '@/lib/admin-ingest';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function s(val: unknown, max = 500): string {
  return String(val || '').slice(0, max);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Honeypot
    if (body.website) {
      return NextResponse.json({ success: true });
    }

    const name = s(body.name, 200);
    const email = s(body.email, 200);
    const phone = s(body.phone, 50);
    const chatSummary = s(body.chatSummary, 5000);
    const topicCategory = s(body.topicCategory, 200);
    const pageUrl = s(body.pageUrl, 500);

    if (!name || !email) {
      return NextResponse.json({ error: 'Name und E-Mail sind erforderlich.' }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Ungueltige E-Mail.' }, { status: 400 });
    }

    const notificationPayload = {
      name,
      email,
      phone,
      disputeType: `Chatbot: ${topicCategory}`,
      message: `[Chatbot-Gespraech von ${pageUrl}]\n\n${chatSummary}`,
    };

    try {
      await sendContactNotification(notificationPayload);
    } catch (mailErr) {
      console.error('[Mail] Chatbot lead notification failed:', mailErr);
    }

    forwardLeadToAdmin({
      name,
      email,
      phone,
      rechtsgebiet: `chatbot:${topicCategory}`,
      message: chatSummary,
      pageUrl,
      raw: body,
    }).catch(() => undefined);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chatbot lead error:', error);
    return NextResponse.json({ error: 'Ein Fehler ist aufgetreten.' }, { status: 500 });
  }
}
