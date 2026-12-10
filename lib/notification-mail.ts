import { getGraphConfig, sendMailViaGraph } from './graph-mailer';

/**
 * Lead-Benachrichtigung via MS Graph an bektas@apos.legal.
 *
 * Ersatz für den ehemaligen Brevo-Flow in `lib/brevo.ts`. Wird von
 * `/api/contact` (Kontaktformular, Kündigungscheck) und
 * `/api/chatbot-lead` (Chatbot-Lead-Formular) genutzt. Der analoge
 * Pfad für die Mandantenaufnahme liegt direkt in
 * `app/api/mandantenaufnahme/route.ts` und nutzt dasselbe
 * Graph-Setup.
 *
 * Best-effort: wenn Graph nicht konfiguriert ist (lokal ohne
 * MS_GRAPH_*-Env-Variablen), wird nur geloggt — der Lead landet
 * trotzdem via `forwardLeadToAdmin()` im APOS-Admin + Telegram.
 */

export interface ContactNotification {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  disputeType?: string;
  disputeValue?: string;
  message: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildHtml(data: ContactNotification): string {
  return `
    <h2>Neue Anfrage über die Website</h2>
    <p><strong>Name:</strong> ${escapeHtml(data.name)}</p>
    <p><strong>E-Mail:</strong> ${escapeHtml(data.email)}</p>
    <p><strong>Unternehmen:</strong> ${escapeHtml(data.company || 'Keine Angabe')}</p>
    <p><strong>Telefon:</strong> ${escapeHtml(data.phone || 'Keine Angabe')}</p>
    <p><strong>Anliegen:</strong> ${escapeHtml(data.disputeType || 'Keine Angabe')}</p>
    <p><strong>Gehaltsspanne:</strong> ${escapeHtml(data.disputeValue || 'Keine Angabe')}</p>
    <p><strong>Nachricht:</strong><br>${escapeHtml(data.message).replace(/\n/g, '<br>')}</p>
  `;
}

export async function sendContactNotification(data: ContactNotification): Promise<void> {
  const cfg = getGraphConfig();
  if (!cfg) {
    console.warn('[Mail] MS Graph nicht konfiguriert — Lead geht ausschließlich via Admin-Ingest.');
    return;
  }
  await sendMailViaGraph(cfg, {
    subject: `Neue Anfrage: ${data.disputeType || 'Allgemein'} — ${data.name}`,
    htmlBody: buildHtml(data),
    toRecipients: ['bektas@apos.legal'],
    attachments: [],
  });
}
