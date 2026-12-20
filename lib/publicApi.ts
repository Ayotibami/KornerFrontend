// Fetch helper for the public, unauthenticated reader-facing pages
// (app/stories, app/stories/[storiId]). Deliberately separate from
// apiRequest in api.ts — that one always reads the auth_token cookie and
// attaches a Bearer header, which is wrong for an anonymous visitor and
// would throw a misleading "session expired" error on any failure.
//
// These are plain GET requests with no auth at all, matching the pattern
// already used for public/unauthenticated calls elsewhere in this app
// (e.g. the login/signup server actions, which also call fetch directly).

import type { PublicStoryDetail, PublicStorySummary } from "@/types/story";
import { PUBLIC_CACHE_SECONDS, PUBLIC_CACHE_TAG } from "@/lib/publicCache";

const BASE_URL = process.env.API_URL ?? "";

// A new object for every request: Next deletes `next` from the one it is given,
// so a shared object would silently stop being cached after its first use.
const cached = () => ({ next: { revalidate: PUBLIC_CACHE_SECONDS, tags: [PUBLIC_CACHE_TAG] } });

// A page rendered from a failed request must not be kept: throwing makes Next
// go on serving the last good copy and try again on a later visit. The one
// exception is the build, where throwing would fail the whole deploy.
function failed<T>(fallback: T, err: unknown): T {
  if (process.env.NEXT_PHASE === "phase-production-build") return fallback;
  throw err;
}

// Listing is side-effect free, so every visitor doesn't need a fresh DB hit on
// every page load.
export async function getPublicStories(
  limit = 20,
  offset = 0,
): Promise<{ stories: PublicStorySummary[]; hasMore: boolean }> {
  try {
    const res = await fetch(
      `${BASE_URL}/user/stories?limit=${limit}&offset=${offset}`,
      cached(),
    );

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText} — URL: ${BASE_URL}/user/stories`);
    }

    const data = await res.json();
    return { stories: data.stories ?? [], hasMore: data.hasMore ?? false };
  } catch (err) {
    console.error("[getPublicStories] failed:", err);
    return failed({ stories: [], hasMore: false }, err);
  }
}

export interface PublicWriter {
  id: string;
  name: string;
  avatar_url: string | null;
  bio: string | null;
  is_ceo: boolean;
}

export async function getPublicWriters(): Promise<PublicWriter[]> {
  try {
    const res = await fetch(`${BASE_URL}/user/writers`, cached());
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.writers ?? [];
  } catch (err) {
    console.error("[getPublicWriters] failed:", err);
    return failed([], err);
  }
}

// View counting happens separately (ViewTracker pings /user/stories/:id/view
// client-side, deduplicated by fingerprint) — not a side effect of this fetch,
// so caching it only delays the displayed `views` number.
//
// Returns null only when the story really does not exist (404). Any other
// failure throws, so an outage is never saved as "story not found".
export async function getPublicStory(storiId: string): Promise<PublicStoryDetail | null> {
  try {
    const res = await fetch(`${BASE_URL}/user/stories/${storiId}`, cached());

    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Failed to load story (${res.status})`);

    const data = await res.json();
    return data.story;
  } catch (err) {
    console.error("[getPublicStory] failed:", err);
    return failed(null, err);
  }
}
