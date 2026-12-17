"use server";

// Server action that fetches a one-time upload signature from the backend, so
// the browser can send an image straight to ImageKit without ever seeing the
// private key. It has to be a server action: the admin's token lives in an
// httpOnly cookie that browser code can't read.

import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api";
import type { ApiResult } from "@/types/api";
import type { UploadPurpose, UploadSignature } from "@/types/media";

const BASE_URL = process.env.API_URL ?? "";

export async function getUploadSignature(
  purpose: UploadPurpose,
): Promise<ApiResult<UploadSignature>> {
  try {
    const cookieStore = await cookies();
    const loggedIn = Boolean(
      cookieStore.get("auth_token")?.value || cookieStore.get("refresh_token")?.value,
    );

    // Signup: the avatar is picked before the account (and so any login) exists.
    // The backend only ever signs the avatar folder on this public endpoint.
    if (!loggedIn && purpose === "avatar") {
      const res = await fetch(`${BASE_URL}/media/signup-signature`, {
        method: "POST",
        cache: "no-store",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.data) {
        return {
          ok: false,
          status: res.status,
          message: body?.message ?? `Request failed (${res.status})`,
        };
      }
      return { ok: true, data: body.data as UploadSignature };
    }

    const res = await apiRequest("/media/signature", {
      method: "POST",
      body: JSON.stringify({ purpose }),
      cache: "no-store",
    });
    const body = await res.json();
    return { ok: true, data: body.data as UploadSignature };
  } catch (err: unknown) {
    const status = (err as { status?: number }).status ?? 500;
    const message = err instanceof Error ? err.message : "Could not prepare the upload.";
    return { ok: false, status, message };
  }
}
