import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type AdminAction = "invite-user" | "reset-password" | "set-user-lock";

interface AdminUserAuthBody {
  action?: AdminAction;
  user_id?: string;
  lock?: boolean;
  full_name?: string;
  username?: string;
  email?: string;
  department_lookup_value_id?: string | null;
  requires_mfa?: boolean;
  group_ids?: string[];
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

function authErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Lỗi không xác định.";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Phương thức không được hỗ trợ." }, 405);
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) {
      return jsonResponse({ error: "Thiếu phiên đăng nhập." }, 401);
    }

    const supabaseUrl = env("SUPABASE_URL");
    const anonKey = env("SUPABASE_ANON_KEY");
    const serviceRoleKey = env("SUPABASE_SERVICE_ROLE_KEY");

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return jsonResponse({ error: "Phiên đăng nhập không hợp lệ." }, 401);
    }

    const { data: canEditAdmin, error: permissionError } = await adminClient
      .schema("security")
      .rpc("fn_has_permission", {
        p_user_id: user.id,
        p_action: "edit",
        p_document_type_id: null,
        p_document_group_id: null,
        p_module_code: "system_admin",
      });

    if (permissionError) throw permissionError;
    if (!canEditAdmin) {
      return jsonResponse({ error: "Bạn không có quyền quản trị hệ thống." }, 403);
    }

    const body = (await req.json()) as AdminUserAuthBody;

    if (body.action === "invite-user") {
      if (!body.email || !body.full_name || !body.username) {
        return jsonResponse({ error: "Thiếu họ tên, username hoặc email." }, 400);
      }

      const { data: inviteData, error: inviteError } =
        await adminClient.auth.admin.inviteUserByEmail(body.email);
      if (inviteError) throw inviteError;

      const invitedUserId = inviteData.user?.id;
      if (!invitedUserId) {
        throw new Error("Supabase Auth không trả về user_id sau khi gửi lời mời.");
      }

      const { data: appUser, error: appUserError } = await adminClient
        .schema("security")
        .from("app_user")
        .insert({
          id: invitedUserId,
          full_name: body.full_name,
          username: body.username,
          email: body.email,
          department_lookup_value_id: body.department_lookup_value_id ?? null,
          requires_mfa: body.requires_mfa ?? false,
          status: "active",
          failed_login_count: 0,
        })
        .select()
        .single();
      if (appUserError) throw appUserError;

      const groupIds = body.group_ids ?? [];
      if (groupIds.length > 0) {
        const { error: groupError } = await adminClient
          .schema("security")
          .from("user_group_member")
          .insert(groupIds.map((groupId) => ({ user_id: invitedUserId, group_id: groupId })));
        if (groupError) throw groupError;
      }

      return jsonResponse({ user: appUser });
    }

    if (body.action === "reset-password") {
      if (!body.user_id) {
        return jsonResponse({ error: "Thiếu user_id." }, 400);
      }

      const { data: appUser, error: appUserError } = await adminClient
        .schema("security")
        .from("app_user")
        .select("email")
        .eq("id", body.user_id)
        .single();
      if (appUserError) throw appUserError;
      if (!appUser?.email) {
        return jsonResponse({ error: "Người dùng chưa có email hợp lệ." }, 400);
      }

      const { error: resetError } = await adminClient.auth.resetPasswordForEmail(
        appUser.email
      );
      if (resetError) throw resetError;

      return jsonResponse({ ok: true });
    }

    if (body.action === "set-user-lock") {
      if (!body.user_id || typeof body.lock !== "boolean") {
        return jsonResponse({ error: "Thiếu user_id hoặc trạng thái khoá." }, 400);
      }

      const { data: currentAppUser, error: currentAppUserError } = await adminClient
        .schema("security")
        .from("app_user")
        .select("status")
        .eq("id", body.user_id)
        .single();
      if (currentAppUserError) throw currentAppUserError;

      const updatePayload = body.lock
        ? { status: "locked" }
        : { status: "active", failed_login_count: 0 };

      const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
        body.user_id,
        { ban_duration: body.lock ? "876000h" : "none" }
      );
      if (authUpdateError) throw authUpdateError;

      const { error: appUserUpdateError } = await adminClient
        .schema("security")
        .from("app_user")
        .update(updatePayload)
        .eq("id", body.user_id);
      if (appUserUpdateError) {
        const rollbackBanDuration =
          currentAppUser?.status === "locked" ? "876000h" : "none";
        await adminClient.auth.admin.updateUserById(body.user_id, {
          ban_duration: rollbackBanDuration,
        });
        throw appUserUpdateError;
      }

      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: "Action không hợp lệ." }, 400);
  } catch (error) {
    return jsonResponse({ error: authErrorMessage(error) }, 500);
  }
});
