import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface LoginFailureBody {
  email?: string;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function env(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Thiếu biến môi trường ${name}.`);
  return value;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Phương thức không được hỗ trợ." }, 405);
  }

  try {
    const body = (await req.json()) as LoginFailureBody;
    const email = body.email?.trim().toLowerCase();

    if (!email) {
      return jsonResponse({ locked: false });
    }

    const adminClient = createClient(
      env("SUPABASE_URL"),
      env("SUPABASE_SERVICE_ROLE_KEY"),
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { data: appUser, error: userError } = await adminClient
      .schema("security")
      .from("app_user")
      .select("id")
      .ilike("email", email)
      .maybeSingle();

    if (userError) throw userError;
    if (!appUser?.id) {
      return jsonResponse({ locked: false });
    }

    const { data: locked, error: recordError } = await adminClient
      .schema("security")
      .rpc("fn_record_login_failure", { p_user_id: appUser.id });
    if (recordError) throw recordError;

    if (locked) {
      const { error: authLockError } = await adminClient.auth.admin.updateUserById(
        appUser.id,
        { ban_duration: "876000h" }
      );
      if (authLockError) throw authLockError;
    }

    return jsonResponse({ locked: Boolean(locked) });
  } catch {
    return jsonResponse({ locked: false });
  }
});
