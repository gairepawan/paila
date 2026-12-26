/**
 * Paila Scheduled Reminder Notifier — Cloudflare Worker (Free Tier)
 *
 * Runs on a cron schedule (default: every 5 minutes).
 * Reads pailaWorkspaces from Cloud Firestore using a read-only service account
 * stored in Cloudflare Worker Secrets (never committed to git).
 *
 * Supports:
 * - Free ntfy.sh push notifications (when workspace.settings.ntfyTopic is set)
 * - Optional Twilio SMS (when TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER are set)
 */

async function base64UrlEncode(data) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function importPrivateKey(pem) {
  const clean = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return crypto.subtle.importKey(
    'pkcs8',
    bytes.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

async function getAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = await base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = await base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );
  const unsigned = `${header}.${claims}`;
  const key = await importPrivateKey(serviceAccount.private_key);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const jwt = `${unsigned}.${await base64UrlEncode(sig)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error(`OAuth token exchange failed: HTTP ${res.status}`);
  const body = await res.json();
  return body.access_token;
}

function unwrapValue(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('mapValue' in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) out[k] = unwrapValue(val);
    return out;
  }
  if ('arrayValue' in v) {
    return (v.arrayValue.values || []).map(unwrapValue);
  }
  return undefined;
}

function getLocalDateTime(now, timeZone) {
  const opts = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...(timeZone ? { timeZone } : {}),
  };
  const parts = new Intl.DateTimeFormat('en-US', opts).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

async function sendNtfy(topic, title, message) {
  const cleaned = String(topic || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleaned) return;
  await fetch(`https://ntfy.sh/${encodeURIComponent(cleaned)}`, {
    method: 'POST',
    headers: { Title: title, Tags: 'seedling' },
    body: message,
  });
}

async function sendTwilioSms(env, to, body) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER || !to) return;
  const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
  await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      From: env.TWILIO_FROM_NUMBER,
      To: to,
      Body: body,
    }),
  });
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(runCheck(env));
  },
  async fetch(_req, env) {
    return new Response(
      JSON.stringify({ ok: true, service: 'paila-reminder-notifier', configured: Boolean(env.FIREBASE_SERVICE_ACCOUNT_JSON) }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  },
};

async function runCheck(env) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const projectId = env.FIRESTORE_PROJECT_ID || sa.project_id;
  const dbId = env.FIRESTORE_DATABASE_ID || 'paila-db';
  const token = await getAccessToken(sa);

  const listUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/pailaWorkspaces?pageSize=200`;
  const res = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Firestore list failed: HTTP ${res.status}`);
  const data = await res.json();
  const docs = data.documents || [];
  const now = new Date();

  for (const doc of docs) {
    const fields = doc.fields || {};
    const settings = unwrapValue(fields.settings) || {};
    const reminders = unwrapValue(fields.reminders) || [];
    const { date: today, minutes: nowMin } = getLocalDateTime(now, settings.timezone || 'UTC');

    for (const r of reminders) {
      if (!r || r.done || !r.smsAlert || r.dueDate !== today || !r.dueTime) continue;
      const [hh, mm] = String(r.dueTime).split(':').map(Number);
      if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;
      const dueMin = hh * 60 + mm;
      // Fire once within the 5-minute cron window
      if (nowMin >= dueMin && nowMin < dueMin + 5) {
        const title = `Paila Reminder: ${r.title}`;
        const body = r.notes ? `${r.notes} (${r.dueTime})` : `Scheduled for ${r.dueTime} · ${r.category}`;
        if (settings.ntfyTopic) await sendNtfy(settings.ntfyTopic, title, body);
        if (settings.phoneNumber) await sendTwilioSms(env, settings.phoneNumber, `${title}\n${body}`);
      }
    }
  }
}
