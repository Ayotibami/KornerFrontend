"use client";

import { useState, useTransition } from "react";
import StoriCardList from "./StoriCardList";
import Button from "@/components/admincomponent/Button";
import type { PublicStorySummary } from "@/types/story";
import { loadMoreStories } from "@/app/stories/load-more-action";

export default function LoadMoreStories({
  initialStories,
  initialHasMore,
  pageSize,
}: {
  initialStories: PublicStorySummary[];
  initialHasMore: boolean;
  pageSize: number;
}) {
  const [stories, setStories] = useState(initialStories);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [offset, setOffset] = useState(initialStories.length);
  const [isPending, startTransition] = useTransition();

  const loadMore = () => {
    startTransition(async () => {
      const result = await loadMoreStories(pageSize, offset);
      setOffset((n) => n + result.stories.length);
      // Saved pages can be a few minutes apart, so a story published in between
      // can push one we already show into the next batch.
      setStories((prev) => [
        ...prev,
        ...result.stories.filter((s) => !prev.some((p) => p.stori_id === s.stori_id)),
      ]);
      setHasMore(result.hasMore);
    });
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 40,
        width: "100%",
      }}
    >
      <StoriCardList stories={stories} />

      {hasMore && (
        <div style={{ pointerEvents: isPending ? "none" : "auto", opacity: isPending ? 0.6 : 1 }}>
          <Button inverted onClick={loadMore}>
            {isPending ? "Loading…" : "Load more stories"}
          </Button>
        </div>
      )}
    </div>
  );
}
