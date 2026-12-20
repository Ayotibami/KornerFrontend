import { NextRequest, NextResponse } from "next/server";

const BASE_URL = process.env.API_URL ?? "";

// Vercel kills middleware that has not answered after about 25 seconds
// (MIDDLEWARE_INVOCATION_TIMEOUT), and a sleeping backend can take longer than
// that to wake. Give up first, so we decide what the admin sees.
const REFRESH_TIMEOUT_MS = 20_000;

// Runs before every request matched by the config below.
//
// Flow:
//   1. auth_token cookie present → let through (token still valid)
//   2. auth_token missing, refresh_token present → call POST /admin/refresh
//        success     → set new auth_token cookie, let through
//        refused     → login has expired (see 4)
//        no answer   → backend is asleep or down; keep the admin logged in
//                        page load   → "waking up" page that retries by itself
//                        form/button → let through; apiRequest refreshes there,
//                                      where it may wait for the backend
//   3. neither cookie → login has expired (see 4)
//   4. login expired:  page load   → redirect to login
//                      form/button → let through; apiRequest answers "Session
//                                    expired", which the button can show. A
//                                    redirect here leaves it spinning forever.
//
// Letting a form/button through is safe because this check is not what protects
// the data: every admin action calls the backend with apiRequest, and the
// backend verifies the token itself.
//
// The matcher excludes /admin/login and /admin/signup so this never
// runs on the auth pages and there's no redirect loop.

export async function middleware(request: NextRequest) {
  const accessToken = request.cookies.get("auth_token")?.value;
  const refreshToken = request.cookies.get("refresh_token")?.value;

  // Server actions are POSTs: they expect data back, not one of our pages.
  const isPageLoad = request.method === "GET" || request.method === "HEAD";

  if (accessToken) {
    return NextResponse.next();
  }

  if (refreshToken) {
    try {
      const res = await fetch(`${BASE_URL}/admin/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
      });

      if (res.ok) {
        const data = await res.json();
        const newAccessToken = data.data?.accessToken;

        if (newAccessToken) {
          const response = NextResponse.next();
          response.cookies.set("auth_token", newAccessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            maxAge: 900,
            path: "/",
          });
          return response;
        }
      } else if (res.status === 429 || res.status >= 500) {
        return backendNotReady(isPageLoad);
      }
    } catch {
      // Timed out, unreachable, or answered with something that is not JSON
      // (a host's "starting up" page). None of these mean the login is bad.
      return backendNotReady(isPageLoad);
    }
  }

  if (!isPageLoad) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/admin/login", request.url);
  return NextResponse.redirect(loginUrl);
}

function backendNotReady(isPageLoad: boolean) {
  // Answering a button with a page of our own would break it and could lose
  // what was typed.
  if (!isPageLoad) {
    return NextResponse.next();
  }

  return new NextResponse(WAKING_PAGE, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "5",
    },
  });
}

// Plain HTML on purpose: nothing else needs to load. An empty href reloads the
// current address.
const WAKING_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="5">
<title>Server dey wake up</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; box-sizing: border-box; font-family: system-ui, sans-serif; text-align: center; background: #f8f9fb; color: #0f1e3d; }
  a { display: inline-block; padding: 12px 28px; border-radius: 12px; background: #1759bd; color: #fff; font-weight: 700; text-decoration: none; }
  @media (prefers-color-scheme: dark) { body { background: #0f1117; color: #f3f4f6; } }
</style>
</head>
<body>
<main>
  <h1>Server dey wake up</h1>
  <p>E dey take small time. This page go try again by itself.</p>
  <p><a href="">Try again now</a></p>
</main>
</body>
</html>`;

export const config = {
  // Runs on all /admin routes except the unauthenticated auth pages
  matcher: ["/admin/((?!login|signup|forgot-password|reset-password).*)"],
};
