import { createClient } from "npm:@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Envoie un e-mail au RAF du site pour chaque alerte pas encore envoyee.
// Demo locale : les e-mails arrivent dans la boite de test de Supabase (Inbucket / Mailpit).
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const URL_ = Deno.env.get("SUPABASE_URL")!;
    const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const caller = createClient(URL_, ANON, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await caller.auth.getUser();
    if (!user) return json({ error: "Not signed in." }, 401);

    const { data: profile } = await caller.from("utilisateurs").select("role").eq("auth_user_id", user.id).single();
    if (!profile || !["raf", "pdg"].includes(profile.role)) return json({ error: "Forbidden." }, 403);

    const admin = createClient(URL_, SERVICE);
    const { data: alertes } = await admin.from("alertes").select("*").eq("email_envoye", false);
    if (!alertes || alertes.length === 0) return json({ sent: 0 });

    const smtp = new SMTPClient({
      connection: {
        hostname: Deno.env.get("SMTP_HOST") ?? "host.docker.internal",
        port: Number(Deno.env.get("SMTP_PORT") ?? "54325"),
        tls: false,
      },
    });

    let sent = 0;
    for (const a of alertes) {
      const { data: raf } = await admin.from("utilisateurs").select("auth_user_id, nom")
        .eq("site_id", a.site_id).eq("role", "raf").eq("actif", true).maybeSingle();
      if (!raf || !raf.auth_user_id) continue;
      const { data: au } = await admin.auth.admin.getUserById(raf.auth_user_id);
      const to = au?.user?.email;
      if (!to) continue;

      await smtp.send({
        from: "mail-tracking@panzani.local",
        to,
        subject: `[Incoming Mail] ${a.message}`,
        content: `Hello ${raf.nom},\n\n${a.message}\n\nPlease check the mail register.`,
      });
      await admin.from("alertes").update({ email_envoye: true }).eq("id", a.id);
      sent++;
    }
    await smtp.close();
    return json({ sent });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
