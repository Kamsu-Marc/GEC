import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  // Réponse aux requêtes préliminaires du navigateur (CORS)
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    console.log("DEBUG:", { url: SUPABASE_URL, anonKeyLength: SUPABASE_ANON_KEY?.length, serviceKeyLength: SUPABASE_SERVICE_ROLE_KEY?.length });

    // Client "identité de l'appelant" : sert uniquement à vérifier QUI appelle
    const authHeader = req.headers.get("Authorization") ?? "";
    const callerClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await callerClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Non authentifié." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Vérifie que l'appelant a bien le rôle admin (via la ligne utilisateurs liée à son auth_user_id)
    const { data: callerProfile, error: profileError } = await callerClient
      .from("utilisateurs")
      .select("role")
      .eq("auth_user_id", user.id)
      .single();

    if (profileError || !callerProfile || callerProfile.role !== "admin") {
      return new Response(
        JSON.stringify({ error: "Accès refusé : réservé à l'administrateur du système." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // À partir d'ici, l'appelant est confirmé admin. On peut utiliser le client service_role.
    const body = await req.json();
    const { email, password, nom, role, site_id, service_id } = body;

    if (!email || !password || !nom || !role) {
      return new Response(
        JSON.stringify({ error: "Champs requis manquants (email, password, nom, role)." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // 1. Création du compte d'authentification
    const { data: newAuthUser, error: createAuthError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (createAuthError || !newAuthUser?.user) {
      return new Response(
        JSON.stringify({ error: `Échec de création du compte : ${createAuthError?.message}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 2. Création de la ligne applicative dans utilisateurs
    const { data: newProfile, error: insertError } = await adminClient
      .from("utilisateurs")
      .insert({
        nom,
        role,
        site_id: site_id ?? null,
        service_id: service_id ?? null,
        auth_user_id: newAuthUser.user.id,
      })
      .select()
      .single();

    if (insertError) {
      // Le compte auth a été créé mais la ligne applicative a échoué : on annule pour rester cohérent
      await adminClient.auth.admin.deleteUser(newAuthUser.user.id);
      return new Response(
        JSON.stringify({ error: `Échec de création du profil : ${insertError.message}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ success: true, utilisateur: newProfile }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: `Erreur serveur : ${err instanceof Error ? err.message : String(err)}` }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});