import { NextRequest, NextResponse } from 'next/server';
import { sendContactNotification } from '@/lib/notification-mail';
import { forwardLeadToAdmin } from '@/lib/admin-ingest';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { name, email, message } = body;

    // Honeypot: if filled, it's a bot
    if (body.website) {
      return NextResponse.json({ success: true });
    }

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: 'Name, email, and message are required.' },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
    }

    const contactData = {
      name: String(name).slice(0, 200),
      email: String(email).slice(0, 200),
      company: body.company ? String(body.company).slice(0, 200) : undefined,
      phone: body.phone ? String(body.phone).slice(0, 50) : undefined,
      disputeType: body.disputeType ? String(body.disputeType).slice(0, 100) : undefined,
      disputeValue: body.disputeValue ? String(body.disputeValue).slice(0, 100) : undefined,
      message: String(message).slice(0, 5000),
    };

    // Lead-Backups: Benachrichtigungs-Mail an bektas@apos.legal via MS Graph +
    // APOS-Admin-Ingest (Telegram-Alert + Admin-Dashboard-Lead). Beide
    // best-effort — bei Fehler bleibt der jeweils andere Pfad erhalten.
    const pageUrl = request.headers.get('referer') ?? null;
    const adminIngest = forwardLeadToAdmin({
      name: contactData.name,
      email: contactData.email,
      phone: contactData.phone ?? null,
      rechtsgebiet: contactData.disputeType ?? null,
      message: contactData.message,
      pageUrl,
      raw: {
        source: 'contact_form',
        company: contactData.company ?? null,
        disputeValue: contactData.disputeValue ?? null,
      },
    });

    const results = await Promise.allSettled([
      sendContactNotification(contactData),
      adminIngest,
    ]);

    const [mailResult, adminResult] = results;
    if (mailResult.status === 'rejected') {
      console.error('[Mail] Contact notification failed:', mailResult.reason);
    }
    if (adminResult.status === 'rejected') {
      console.error('APOS admin ingest failed:', adminResult.reason);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { error: 'An error occurred processing your request.' },
      { status: 500 }
    );
  }
}
