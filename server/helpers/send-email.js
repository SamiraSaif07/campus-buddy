// The only file that talks to Brevo, so changing the email service later changes nothing else.
const brevoUrl = 'https://api.brevo.com/v3/smtp/email';
const senderName = 'Campus Buddy';
const timeoutMs = 10_000;

// Throws on any failure. The caller decides what the student sees; Brevo's own answer is only ever
// logged, because it names the account problem (bad key, blocked IP, unverified sender).
export async function sendEmail({ to, subject, text, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error('BREVO_API_KEY and EMAIL_FROM must both be set in .env');

  const response = await fetch(brevoUrl, {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: senderName, email: from },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    // Without a limit, a stuck connection would leave the student on a spinner for minutes.
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Brevo answered ${response.status}: ${detail.slice(0, 300)}`);
  }
}
