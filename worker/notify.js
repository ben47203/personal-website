// POST /api/notify (routed from worker/index.js)
// Both site forms (contact + blog subscribe) post here; each submission is
// emailed to NOTIFY_TO via Resend. Env vars (Worker → Settings → Variables):
//   RESEND_API_KEY  secret
//   NOTIFY_TO       where notifications go
//   NOTIFY_FROM     verified Resend sender, e.g. "Website <website@benjbryant.com>"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITS = { name: 200, email: 320, message: 5000 };

function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function clean(value, max) {
    return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export async function handleNotify(request, env) {
    let data;
    try {
        data = await request.json();
    } catch {
        return json({ error: 'Invalid request' }, 400);
    }

    // honeypot: real people never fill the hidden "website" field
    if (data.website) return json({ ok: true });

    const type = data.type;
    const email = clean(data.email, LIMITS.email);
    if (!EMAIL_RE.test(email)) return json({ error: 'Invalid email' }, 400);

    let subject, text, replyTo;
    if (type === 'contact') {
        const name = clean(data.name, LIMITS.name);
        const message = clean(data.message, LIMITS.message);
        if (!name || !message) return json({ error: 'Missing fields' }, 400);
        subject = `Website message from ${name}`;
        text = `Name: ${name}\nEmail: ${email}\n\n${message}`;
        replyTo = email;
    } else if (type === 'subscribe') {
        subject = `New blog subscriber: ${email}`;
        text = `${email} signed up for blog updates on the website.`;
        replyTo = email;
    } else {
        return json({ error: 'Unknown form' }, 400);
    }

    if (!env.RESEND_API_KEY || !env.NOTIFY_TO || !env.NOTIFY_FROM) {
        return json({ error: 'Email is not configured' }, 500);
    }

    const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            from: env.NOTIFY_FROM,
            to: [env.NOTIFY_TO],
            reply_to: replyTo,
            subject,
            text,
        }),
    });

    if (!res.ok) {
        console.error('Resend error', res.status, await res.text());
        return json({ error: 'Could not send' }, 502);
    }
    return json({ ok: true });
}
