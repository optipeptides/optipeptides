// ─────────────────────────────────────────────────────────────────────────────
// Netlify Function: send-order.js
// Triggered when a customer submits the checkout form.
// Sends:
//   1. Order confirmation email to the customer
//   2. New order notification email to the store owner
//
// Uses: nodemailer with SMTP (works with any provider: Gmail, SendGrid, etc.)
//       Set all credentials as Netlify environment variables — never hard-code.
//
// Environment variables required (set in Netlify Dashboard → Site Settings → Env):
//   SMTP_HOST         e.g. smtp.gmail.com
//   SMTP_PORT         e.g. 465 (SSL) or 587 (TLS)
//   SMTP_SECURE       "true" for port 465, "false" for 587
//   SMTP_USER         your sending email address
//   SMTP_PASS         your email password or app password
//   OWNER_EMAIL       email that receives new order notifications
//   STORE_NAME        e.g. "Opti Peptides"
//   STORE_EMAIL       the "from" address shown to customers
// ─────────────────────────────────────────────────────────────────────────────

const nodemailer = require('nodemailer');

// ── CORS headers ──────────────────────────────────────────────────────────────
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

// ── Main handler ──────────────────────────────────────────────────────────────
exports.handler = async function (event) {

  // Preflight CORS
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  // ── Parse body ───────────────────────────────────────────────────────────────
  let body;
  try {
    body = JSON.parse(event.body);
  } catch {
    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid JSON body' }) };
  }

  const { customer, items, total, orderId } = body;

  // Basic validation
  if (!customer?.email || !customer?.firstName || !items?.length) {
    return {
      statusCode: 400,
      headers: HEADERS,
      body: JSON.stringify({ error: 'Missing required fields: customer.email, customer.firstName, items' }),
    };
  }

  // ── SMTP transport ───────────────────────────────────────────────────────────
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '465', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const storeName  = process.env.STORE_NAME  || 'Opti Peptides';
  const storeEmail = process.env.STORE_EMAIL || process.env.SMTP_USER;
  const ownerEmail = process.env.OWNER_EMAIL;

  // ── Build order table rows ───────────────────────────────────────────────────
  const itemRowsHtml = items.map(item => `
    <tr>
      <td style="padding:10px 12px;border-bottom:1px solid #e8e5e0;font-weight:600;color:#0d0d0c">${item.name}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e8e5e0;color:#62605a">${item.conc}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e8e5e0;text-align:center;color:#0d0d0c">${item.qty}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e8e5e0;text-align:right;font-weight:700;color:#0d0d0c">£${(item.price * item.qty).toFixed(2)}</td>
    </tr>`).join('');

  const itemRowsText = items.map(i =>
    `  ${i.name} (${i.conc}) x${i.qty} — £${(i.price * i.qty).toFixed(2)}`
  ).join('\n');

  // ── Customer confirmation email ──────────────────────────────────────────────
  const customerHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f0ed;font-family:'Inter',-apple-system,'Helvetica Neue',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f2f0ed;padding:40px 20px">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">

        <!-- Header -->
        <tr><td style="background:#0d0d0c;padding:32px 40px;border-radius:8px 8px 0 0">
          <p style="margin:0;font-size:20px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#ffffff">${storeName}</p>
          <p style="margin:6px 0 0;font-size:12px;font-weight:500;color:rgba(255,255,255,.5);letter-spacing:.04em">Research-Grade Compounds</p>
        </td></tr>

        <!-- Body -->
        <tr><td style="background:#ffffff;padding:40px">
          <p style="font-size:24px;font-weight:800;color:#0d0d0c;margin:0 0 8px">Order Confirmed</p>
          <p style="font-size:14px;color:#62605a;margin:0 0 24px">Order reference: <strong style="color:#0d0d0c">${orderId}</strong></p>

          <p style="font-size:15px;color:#0d0d0c;margin:0 0 24px">
            Dear ${customer.firstName},<br><br>
            Thank you for your research order. We have received your request and will process it within 24 hours.
          </p>

          <!-- Order summary -->
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d4d0c9;border-radius:4px;overflow:hidden;margin-bottom:24px">
            <tr style="background:#f2f0ed">
              <th style="padding:10px 12px;text-align:left;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9790">Compound</th>
              <th style="padding:10px 12px;text-align:left;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9790">Quantity</th>
              <th style="padding:10px 12px;text-align:center;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9790">Units</th>
              <th style="padding:10px 12px;text-align:right;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9790">Subtotal</th>
            </tr>
            ${itemRowsHtml}
            <tr style="background:#f2f0ed">
              <td colspan="3" style="padding:12px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#0d0d0c">Total</td>
              <td style="padding:12px;text-align:right;font-size:18px;font-weight:800;color:#0d0d0c">£${parseFloat(total).toFixed(2)}</td>
            </tr>
          </table>

          <!-- Shipping details -->
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d4d0c9;border-radius:4px;margin-bottom:28px">
            <tr><td style="padding:14px 16px;background:#f2f0ed;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9790;border-bottom:1px solid #d4d0c9">Shipping Address</td></tr>
            <tr><td style="padding:14px 16px;font-size:14px;color:#0d0d0c;line-height:1.7">
              ${customer.firstName} ${customer.lastName}<br>
              ${customer.institution ? customer.institution + '<br>' : ''}
              ${customer.address}<br>
              ${customer.city}, ${customer.postcode}<br>
              ${customer.country}
            </td></tr>
          </table>

          <!-- Research disclaimer -->
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#0e0505;border:1px solid rgba(139,28,28,.35);border-radius:4px;margin-bottom:24px">
            <tr><td style="padding:16px 18px">
              <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,185,185,.85)">⚠ Research Use Only Reminder</p>
              <p style="margin:0;font-size:12px;font-weight:500;color:rgba(255,255,255,.6);line-height:1.75">All compounds are strictly for in-vitro scientific research only. Not for human consumption or veterinary use. For use by qualified researchers aged 18+ only in licensed laboratory environments.</p>
            </td></tr>
          </table>

          <p style="font-size:14px;color:#62605a;line-height:1.75;margin:0">
            If you have any questions about your order, please contact us at <a href="mailto:${storeEmail}" style="color:#0d0d0c;font-weight:600">${storeEmail}</a>
          </p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#0d0d0c;padding:24px 40px;border-radius:0 0 8px 8px;text-align:center">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:rgba(255,255,255,.35);letter-spacing:.08em;text-transform:uppercase">${storeName} · All Rights Reserved</p>
          <p style="margin:0;font-size:10px;color:rgba(255,255,255,.2)">All products for in-vitro scientific research only · Not for human consumption · 18+ only</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const customerText = `
ORDER CONFIRMED — ${storeName}
Order Reference: ${orderId}

Dear ${customer.firstName},

Thank you for your research order. We will process it within 24 hours.

ORDER SUMMARY
─────────────────────────────────
${itemRowsText}
─────────────────────────────────
Total: £${parseFloat(total).toFixed(2)}

SHIPPING ADDRESS
${customer.firstName} ${customer.lastName}
${customer.institution ? customer.institution + '\n' : ''}${customer.address}
${customer.city}, ${customer.postcode}
${customer.country}

⚠ RESEARCH USE ONLY
All compounds are strictly for in-vitro scientific research only.
Not for human consumption or veterinary use. 18+ only.

Questions? Contact us at ${storeEmail}

${storeName} · All Rights Reserved
`;

  // ── Owner notification email ──────────────────────────────────────────────────
  const ownerHtml = `
<!DOCTYPE html>
<html>
<body style="font-family:'Inter',-apple-system,sans-serif;background:#f2f0ed;padding:32px;margin:0">
  <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #d4d0c9;border-radius:6px;overflow:hidden">
    <div style="background:#0d0d0c;padding:24px 32px">
      <p style="margin:0;color:#fff;font-size:18px;font-weight:800">🔔 New Research Order — ${storeName}</p>
      <p style="margin:6px 0 0;color:rgba(255,255,255,.5);font-size:13px">Order ID: ${orderId}</p>
    </div>
    <div style="padding:32px">
      <p style="font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9790;margin:0 0 8px">Customer</p>
      <p style="font-size:15px;color:#0d0d0c;margin:0 0 4px;font-weight:600">${customer.firstName} ${customer.lastName}</p>
      <p style="font-size:14px;color:#62605a;margin:0 0 4px">${customer.email}</p>
      ${customer.institution ? `<p style="font-size:14px;color:#62605a;margin:0 0 4px">${customer.institution}</p>` : ''}
      <p style="font-size:14px;color:#62605a;margin:0 0 20px">${customer.address}, ${customer.city}, ${customer.postcode}, ${customer.country}</p>

      <p style="font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9790;margin:0 0 8px">Order Items</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d4d0c9;border-radius:4px;overflow:hidden;margin-bottom:16px">
        <tr style="background:#f2f0ed">
          <th style="padding:8px 12px;text-align:left;font-size:11px;color:#9a9790;font-weight:700;text-transform:uppercase;letter-spacing:.06em">Compound</th>
          <th style="padding:8px 12px;text-align:center;font-size:11px;color:#9a9790;font-weight:700;text-transform:uppercase;letter-spacing:.06em">Qty</th>
          <th style="padding:8px 12px;text-align:right;font-size:11px;color:#9a9790;font-weight:700;text-transform:uppercase;letter-spacing:.06em">Price</th>
        </tr>
        ${itemRowsHtml}
      </table>

      <p style="font-size:20px;font-weight:800;color:#0d0d0c;text-align:right;margin:0">Total: £${parseFloat(total).toFixed(2)}</p>
    </div>
  </div>
</body>
</html>`;

  // ── Send emails ───────────────────────────────────────────────────────────────
  try {
    // 1. Customer confirmation
    await transporter.sendMail({
      from: `"${storeName}" <${storeEmail}>`,
      to: customer.email,
      subject: `Order Confirmed — ${orderId} | ${storeName}`,
      text: customerText,
      html: customerHtml,
    });

    // 2. Owner notification (only if OWNER_EMAIL is set)
    if (ownerEmail) {
      await transporter.sendMail({
        from: `"${storeName} Orders" <${storeEmail}>`,
        to: ownerEmail,
        subject: `New Order ${orderId} — £${parseFloat(total).toFixed(2)} — ${customer.firstName} ${customer.lastName}`,
        html: ownerHtml,
        text: `New order ${orderId} from ${customer.firstName} ${customer.lastName} (${customer.email}). Total: £${parseFloat(total).toFixed(2)}`,
      });
    }

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({ success: true, orderId }),
    };

  } catch (err) {
    console.error('Email send error:', err);
    return {
      statusCode: 500,
      headers: HEADERS,
      body: JSON.stringify({ error: 'Failed to send confirmation email. Order was received — please contact us.' }),
    };
  }
};
