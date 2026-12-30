/* Mail transport for the reference backend (Phase 8: real SMTP delivery).
 *
 * Two transports, selected by environment:
 *
 * 1. SMTP (production-shaped): when MIBOS_SMTP_HOST is set, the reset email
 *    is delivered over SMTP using a minimal built-in client (no external
 *    dependencies) supporting plain connections, STARTTLS upgrade,
 *    implicit TLS (port 465 / MIBOS_SMTP_SECURE=true), and AUTH PLAIN/LOGIN
 *    when MIBOS_SMTP_USER is configured. Delivery failures fall back to the
 *    outbox file so password-reset flows never break because of mail.
 *
 * 2. Dev outbox (default): each email is appended as a JSON line to
 *    MIBOS_OUTBOX (default server/outbox.jsonl) so flows can be exercised
 *    without an MTA. The outbox contains live reset tokens: never commit
 *    or deploy it.
 *
 * Env: MIBOS_SMTP_HOST, MIBOS_SMTP_PORT (587), MIBOS_SMTP_USER,
 *      MIBOS_SMTP_PASS, MIBOS_SMTP_SECURE, MIBOS_MAIL_FROM,
 *      MIBOS_SMTP_TIMEOUT_MS (10000), MIBOS_OUTBOX.
 * The Laravel app uses its configured mailer (log/smtp/...) instead.
 */
'use strict';

const fs = require('fs');
const net = require('net');
const tls = require('tls');
const path = require('path');

const OUTBOX = process.env.MIBOS_OUTBOX || path.join(__dirname, 'outbox.jsonl');

const SMTP = {
  host: process.env.MIBOS_SMTP_HOST || '',
  port: parseInt(process.env.MIBOS_SMTP_PORT || '587', 10) || 587,
  user: process.env.MIBOS_SMTP_USER || '',
  pass: process.env.MIBOS_SMTP_PASS || '',
  secure: process.env.MIBOS_SMTP_SECURE === 'true',
  timeoutMs: parseInt(process.env.MIBOS_SMTP_TIMEOUT_MS || '10000', 10) || 10000,
  from: process.env.MIBOS_MAIL_FROM || 'MANAB-IBO <no-reply@manabibo.local>',
};

function buildResetLink(email, token) {
  const base = process.env.MIBOS_PUBLIC_BASE_URL || '';
  return `${base}/#/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
}

function envelopeAddress(from) {
  const m = String(from).match(/<([^>]+)>/);
  return m ? m[1] : String(from).trim();
}

function buildMessage(email) {
  const body = email.text.replace(/\n/g, '\r\n');
  return [
    `From: ${SMTP.from}`,
    `To: ${email.to}`,
    `Subject: ${email.subject}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    body,
  ].join('\r\n');
}

/* Minimal SMTP session over a net/tls socket. Resolves on successful DATA
 * acceptance; rejects on any protocol error or timeout. */
function deliverSmtp(email) {
  return new Promise((resolve, reject) => {
    const secure = SMTP.secure || SMTP.port === 465;
    let socket = secure
      ? tls.connect({ host: SMTP.host, port: SMTP.port, servername: SMTP.host })
      : net.connect({ host: SMTP.host, port: SMTP.port });
    let buffer = '';
    let settled = false;
    const waiters = [];

    const timer = setTimeout(() => fail(new Error('SMTP timeout after ' + SMTP.timeoutMs + 'ms')), SMTP.timeoutMs);

    function fail(err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket.destroy(); } catch (e) { /* noop */ }
      reject(err);
    }
    function done() {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket.end(); } catch (e) { /* noop */ }
      resolve();
    }
    function onData(chunk) {
      buffer += chunk.toString('utf8');
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).replace(/\r$/, '');
        buffer = buffer.slice(idx + 1);
        const waiter = waiters.shift();
        if (waiter) waiter(line);
      }
    }
    function attach(sock) {
      socket = sock;
      sock.on('data', onData);
      sock.on('error', fail);
      sock.on('close', () => { if (!settled) fail(new Error('SMTP connection closed unexpectedly')); });
    }
    attach(socket);

    function send(line) { socket.write(line + '\r\n'); }
    /* Read one reply: resolves with {code, lines} collecting multiline 250-… */
    function readReply() {
      return new Promise((res, rej) => {
        const lines = [];
        const step = line => {
          lines.push(line);
          const m = line.match(/^(\d{3})([ -]?)/);
          if (!m) { rej(new Error('Malformed SMTP reply: ' + line)); return; }
          if (m[2] === ' ') res({ code: parseInt(m[1], 10), lines });
          else waiters.push(step);
        };
        waiters.push(step);
      });
    }
    async function expect(wanted, what) {
      const r = await readReply();
      if (r.code !== wanted) throw new Error(`SMTP ${what}: expected ${wanted}, got ${r.code} (${r.lines.join(' | ')})`);
      return r;
    }
    function extensions(ehloReply) {
      const ext = {};
      for (const line of ehloReply.lines) {
        const parts = line.slice(4).trim().split(/\s+/);
        ext[parts[0].toUpperCase()] = parts.slice(1).join(' ');
      }
      return ext;
    }

    (async () => {
      await expect(220, 'greeting');
      send('EHLO manab-ibo.local');
      let ehlo = await expect(250, 'EHLO');
      let ext = extensions(ehlo);

      if (!secure && ext.STARTTLS) {
        send('STARTTLS');
        await expect(220, 'STARTTLS');
        socket.removeAllListeners('data');
        buffer = '';
        const tlsSocket = tls.connect({ socket, servername: SMTP.host });
        attach(tlsSocket);
        await new Promise((res, rej) => {
          tlsSocket.once('secureConnect', res);
          tlsSocket.once('error', rej);
        });
        send('EHLO manab-ibo.local');
        ehlo = await expect(250, 'EHLO after STARTTLS');
        ext = extensions(ehlo);
      }

      if (SMTP.user) {
        const authExt = (ext.AUTH || '').toUpperCase();
        if (authExt.includes('PLAIN')) {
          const token = Buffer.from('\0' + SMTP.user + '\0' + SMTP.pass).toString('base64');
          send('AUTH PLAIN ' + token);
          await expect(235, 'AUTH PLAIN');
        } else if (authExt.includes('LOGIN')) {
          send('AUTH LOGIN');
          await expect(334, 'AUTH LOGIN');
          send(Buffer.from(SMTP.user).toString('base64'));
          await expect(334, 'AUTH LOGIN user');
          send(Buffer.from(SMTP.pass).toString('base64'));
          await expect(235, 'AUTH LOGIN pass');
        } else {
          throw new Error('SMTP server offers no supported AUTH mechanism');
        }
      }

      send('MAIL FROM:<' + envelopeAddress(SMTP.from) + '>');
      await expect(250, 'MAIL FROM');
      send('RCPT TO:<' + email.to + '>');
      await expect(250, 'RCPT TO');
      send('DATA');
      await expect(354, 'DATA');
      const stuffed = buildMessage(email).split('\r\n').map(l => (l.startsWith('.') ? '.' + l : l)).join('\r\n');
      socket.write(stuffed + '\r\n.\r\n');
      await expect(250, 'message body');
      try { send('QUIT'); } catch (e) { /* noop */ }
      done();
    })().catch(fail);
  });
}

function writeOutbox(email) {
  try {
    fs.appendFileSync(OUTBOX, JSON.stringify(email) + '\n');
  } catch (e) {
    console.error('[mailer] failed to write outbox:', e.message);
  }
}

async function sendResetEmail({ to, token }) {
  const link = buildResetLink(to, token);
  const email = {
    to,
    subject: 'Reset your MANAB-IBO password',
    text: `We received a request to reset the password for ${to}.\n\n`
      + `Open this link within 60 minutes to choose a new password (single-use):\n${link}\n\n`
      + 'If you did not request this, ignore this email.',
    link,
    at: new Date().toISOString(),
  };
  if (SMTP.host) {
    try {
      await deliverSmtp(email);
      console.log(`[mailer] password-reset email for ${to} -> SMTP ${SMTP.host}:${SMTP.port}`);
      email.transport = 'smtp';
      return email;
    } catch (e) {
      console.error(`[mailer] SMTP delivery to ${SMTP.host}:${SMTP.port} failed (${e.message}); falling back to outbox`);
    }
  }
  writeOutbox(email);
  console.log(`[mailer] password-reset email for ${to} -> ${OUTBOX}`);
  return email;
}

module.exports = { sendResetEmail, buildResetLink, OUTBOX, SMTP, deliverSmtp };
