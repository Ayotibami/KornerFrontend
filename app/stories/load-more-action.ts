"use server";

import { getPublicStories } from "@/lib/publicApi";
import type { PublicStorySummary } from "@/types/story";

export async function loadMoreStories(
  limit: number,
  offset: number,
): Promise<{ stories: PublicStorySummary[]; hasMore: boolean }> {
  try {
    return await getPublicStories(limit, offset);
  } catch {
    // Keep the button so the reader can simply press it again.
    return { stories: [], hasMore: true };
  }
}
