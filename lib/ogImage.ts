// Link previews (WhatsApp, Facebook, X…) fetch the og:image themselves, and
// WhatsApp quietly shows no image when it is too big (roughly over 300 KB) or
// slow. Covers are uploaded as full-size originals (a 2 MB PNG is common), so
// the preview gets a 1200×630 JPEG made by the image host instead (ImageKit for
// new covers, Cloudinary for old ones). The cover shown on the page itself is
// not touched.

const CLOUDINARY_UPLOAD = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

// Cloudinary derives and caches this on first request; f_jpg (not f_auto) so
// every crawler gets a format it understands.
const PREVIEW_TRANSFORM = "c_fill,w_1200,h_630,q_auto:good,f_jpg/";

// ImageKit: w+h gives exactly 1200×630, fo-auto crops around the subject (faces)
// instead of dead-centre, f-jpg for the same every-crawler reason as above.
// Only a plain file URL qualifies — one that already has a query is left alone.
const IMAGEKIT_FILE = /^https:\/\/ik\.imagekit\.io\/[^/?]+\/[^?]+$/;
const IMAGEKIT_PREVIEW_TRANSFORM = "?tr=w-1200,h-630,fo-auto,f-jpg,q-80";

export function ogImageUrl(url: string): string {
  if (IMAGEKIT_FILE.test(url)) return `${url}${IMAGEKIT_PREVIEW_TRANSFORM}`;

  const match = CLOUDINARY_UPLOAD.exec(url);
  // Not an untransformed Cloudinary/ImageKit upload (another host, a GIF picker
  // link, or a URL that already carries transformations): leave it exactly as it is.
  if (!match) return url;
  return `${match[1]}${PREVIEW_TRANSFORM}${match[2]}`;
}
