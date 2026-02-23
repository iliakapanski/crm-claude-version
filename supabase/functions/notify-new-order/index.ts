import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-notify-secret",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- Secret key validation (protects against external spam) ---
    const notifySecret = Deno.env.get("NOTIFY_SECRET_KEY");
    const requestSecret = req.headers.get("x-notify-secret");
    if (!notifySecret || requestSecret !== notifySecret) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { orderId, eventType } = await req.json();
    if (!orderId || typeof orderId !== "string" || orderId.length > 100) {
      return new Response(JSON.stringify({ error: "Invalid request" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (!resendApiKey) {
      console.log("RESEND_API_KEY not configured, skipping email notification");
      return new Response(JSON.stringify({ message: "Email not configured" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch order
    const { data: order } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (!order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch order files
    const { data: orderFiles } = await supabase
      .from("order_files")
      .select("*")
      .eq("order_id", orderId);

    // Generate signed URLs for each file (valid for 7 days)
    const fileLinks: { name: string; url: string }[] = [];
    if (orderFiles && orderFiles.length > 0) {
      for (const file of orderFiles) {
        const { data: signedData } = await supabase.storage
          .from("order-files")
          .createSignedUrl(file.file_path, 60 * 60 * 24 * 7); // 7 days
        if (signedData?.signedUrl) {
          fileLinks.push({ name: file.file_name, url: signedData.signedUrl });
        }
      }
    }

    const managerEmail = "info@qaz-jihaz.kz";
    const orderTypeLabels: Record<string, string> = {
      new_order: "Новый заказ",
      facades_order: "Новый заказ Фасадов",
      veneer_order: "Новый заказ Шпонирование",
      reclamation: "Рекламация",
      small_order: "Мелкий заказ",
    };
    const orderTypeLabel = orderTypeLabels[order.order_type] ?? order.order_type;

    let subject: string;
    let eventHeader: string;

    if (eventType === "archived") {
      subject = `Лид в архиве: ${order.client_name}`;
      eventHeader = `Лид перемещён в архив`;
    } else if (eventType === "lost") {
      subject = `Сделка не состоялась: ${order.client_name}`;
      eventHeader = `Сделка не состоялась`;
    } else {
      subject = `${orderTypeLabel}: ${order.client_name}`;
      eventHeader = orderTypeLabel;
    }

    // Escape HTML to prevent XSS in email
    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    // Build files HTML section
    let filesHtml = "";
    if (fileLinks.length > 0) {
      const fileItems = fileLinks
        .map((f) => `<li><a href="${escapeHtml(f.url)}" target="_blank">${escapeHtml(f.name)}</a></li>`)
        .join("");
      filesHtml = `<p><strong>Прикреплённые файлы:</strong></p><ul>${fileItems}</ul>`;
    } else {
      filesHtml = `<p><strong>Прикреплённые файлы:</strong> —</p>`;
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: Deno.env.get("RESEND_FROM_EMAIL") || "onboarding@resend.dev",
        to: [managerEmail],
        subject,
        html: `
          <h2>${escapeHtml(eventHeader)}</h2>
          <p><strong>Тип заявки:</strong> ${escapeHtml(orderTypeLabel)}</p>
          <p><strong>Клиент:</strong> ${escapeHtml(order.client_name)}</p>
          <p><strong>Телефон:</strong> ${escapeHtml(order.client_phone)}</p>
          <p><strong>Email:</strong> ${order.client_email ? escapeHtml(order.client_email) : "—"}</p>
          <p><strong>Описание:</strong> ${order.description ? escapeHtml(order.description) : "—"}</p>
          <p><strong>Дата создания:</strong> ${new Date(order.created_at).toLocaleString("ru-RU")}</p>
          ${filesHtml}
        `,
      }),
    });

    const emailResult = await res.json();
    console.log("Email sent:", emailResult);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    // Log detailed error server-side only, never expose to client
    console.error("Error in notify-new-order:", error);
    return new Response(
      JSON.stringify({ error: "Не удалось отправить уведомление. Попробуйте позже." }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
