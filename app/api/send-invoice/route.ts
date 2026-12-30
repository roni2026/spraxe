// app/api/send-invoice/route.ts
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireFeature } from '@/lib/auth/require-feature';
import { NextResponse } from 'next/server';
import { getInvoiceData, generateEmailInvoiceHTML } from '@/lib/invoice/invoice-generator';

export async function POST(req: Request) {
  try {
    const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const { data: { user } } = await supabaseAdmin.auth.getUser(token);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const { orderId } = await req.json();
    if (typeof orderId !== 'string') return NextResponse.json({ error: 'Missing order' }, { status: 400 });
    const { data: order } = await supabaseAdmin.from('orders').select('user_id').eq('id', orderId).maybeSingle();
    const own = order?.user_id === user.id;
    if (!own) {
      const denied = await requireFeature(req, 'orders');
      if (denied) return denied;
    }
    if (!order?.user_id) return NextResponse.json({ error: 'No account for order' }, { status: 404 });
    const account = own ? user : (await supabaseAdmin.auth.admin.getUserById(order.user_id)).data.user;
    const email = account?.email;
    if (!email || !account.email_confirmed_at) {
      return NextResponse.json({ error: 'Verified email required' }, { status: 400 });
    }

    // 1. Fetch Invoice Data
    const invoiceData = await getInvoiceData(orderId);
    if (!invoiceData) {
      return NextResponse.json({ error: 'Invoice data not found' }, { status: 404 });
    }

    // 2. Generate HTML
    const emailHtml = generateEmailInvoiceHTML(invoiceData);

    // 3. Prepare Brevo API Request
    const apiKey = process.env.BREVO_API_KEY; 
    
    if (!apiKey) {
      console.error("Missing BREVO_API_KEY");
      return NextResponse.json({ error: "Server config error: Missing API Key" }, { status: 500 });
    }

    // 👇 UPDATED SENDER DETAILS HERE
    const payload = {
      sender: {
        name: "Spraxe", 
        email: "spraxecare@gmail.com" // This email MUST be verified in Brevo
      },
      to: [
        {
          email: email,
          name: invoiceData.customer.name
        }
      ],
      subject: `Order #${invoiceData.invoiceNumber} Confirmation`,
      htmlContent: emailHtml
    };

    // 4. Send via HTTP (Port 443 - Uses API Key, ignores SMTP Host/User)
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error("Brevo API Error:", errorData);
      throw new Error(`Brevo API Failed: ${errorData.message || response.statusText}`);
    }

    const data = await response.json();
    console.log('Email sent via API:', data.messageId);

    return NextResponse.json({ success: true, messageId: data.messageId });

  } catch (error: any) {
    console.error('Email Failed:', error);
    return NextResponse.json({ error: 'Invoice delivery failed' }, { status: 500 });
  }
}
