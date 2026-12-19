// next/image normally sends every remote picture through Vercel's image
// optimizer, which re-processes what ImageKit can already resize itself and
// counts against Vercel's monthly image limit. This loader points the browser
// straight at ImageKit, asking for the width next/image wants.
//
// ImageKit picks the best format for the browser on its own, and `c-at_max`
// only ever scales down.

export function isImageKitUrl(src: string): boolean {
  return src.startsWith("https://ik.imagekit.io/");
}

export function imagekitLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  const [base, query = ""] = src.split("?");
  const params = new URLSearchParams(query);
  const resize = `w-${width},c-at_max,q-${quality ?? 75}`;
  // A picture that already carries a transform keeps it; the resize is chained after.
  const existing = params.get("tr");
  params.set("tr", existing ? `${existing}:${resize}` : resize);
  return `${base}?${params.toString().replace(/%2C/g, ",").replace(/%3A/g, ":")}`;
}
