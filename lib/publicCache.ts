// How long the reader-facing pages keep what the backend sent, and the label
// that lets an admin change clear it at once (updateTag / revalidateTag).
//
// Every public fetch carries the same label on purpose: one story shows up on
// the home page, the list, its own page and under other stories.
export const PUBLIC_CACHE_SECONDS = 300;
export const PUBLIC_CACHE_TAG = "public-content";
