"use client";

// Drop-in replacement for next/image at every place that shows an uploaded
// picture (avatars, story covers, story images). If the file can't be loaded —
// the host is down, the file was deleted, or it was uploaded to a hosting
// account that no longer exists — it renders `fallback` instead of the
// browser's broken-image icon. The default fallback is nothing, so the
// container's own background (every avatar/cover wrapper has one) shows
// through and the page still looks intentional.
//
// ImageKit pictures are resized by ImageKit itself (see imagekitLoader), not
// by Vercel. GIFs are served as stored so they keep moving.

import Image, { type ImageProps } from "next/image";
import { useState, type ReactNode } from "react";
import { imagekitLoader, isImageKitUrl } from "@/lib/imagekitLoader";

export default function SafeImage({
  fallback = null,
  onError,
  ...props
}: ImageProps & { fallback?: ReactNode }) {
  // Remember WHICH src failed, so picking a different picture later (same
  // component instance, new src) gets a fresh attempt.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const current = typeof props.src === "string" ? props.src : "";
  if (failedSrc !== null && failedSrc === current) return <>{fallback}</>;

  const fromImageKit = isImageKitUrl(current);
  const isGif = fromImageKit && /\.gif(\?|$)/i.test(current);

  return (
    <Image
      {...props}
      {...(fromImageKit && !props.unoptimized ? (isGif ? { unoptimized: true } : { loader: imagekitLoader }) : {})}
      onError={(e) => {
        setFailedSrc(current);
        onError?.(e);
      }}
    />
  );
}
