// Every image upload in Korner goes through uploadImage(). It asks the backend
// for a one-time signature (see mediaActions.ts) and sends the file straight to
// ImageKit from the browser, so image bytes never pass through Korner's servers.
//
// While the backend is still on Cloudinary (or hasn't been updated yet), the
// signature answer says so and the original unsigned Cloudinary upload runs
// instead — nothing changes until the backend flips MEDIA_PROVIDER.

import { uploadToCloudinary } from "@/lib/cloudinary";
import { shrinkImage } from "@/lib/imageShrink";
import { getUploadSignature } from "@/lib/mediaActions";
import type { ImageKitSignature, UploadedImage, UploadPurpose } from "@/types/media";

// ImageKit's free plan rejects anything bigger. Checked here so the writer gets
// an answer straight away instead of after a long failed upload.
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

const MAX_ATTEMPTS = 3;

class UploadError extends Error {
  retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "UploadError";
    this.retryable = retryable;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// One upload attempt with an already-fetched signature. Exported for tests.
export async function uploadToImageKit(file: File, sig: ImageKitSignature): Promise<UploadedImage> {
  const form = new FormData();
  form.append("file", file);
  form.append("fileName", file.name || "image");
  form.append("publicKey", sig.public_key);
  form.append("signature", sig.signature);
  form.append("expire", String(sig.expire));
  form.append("token", sig.token);
  form.append("folder", sig.folder);
  form.append("useUniqueFileName", "true");

  let res: Response;
  try {
    res = await fetch(sig.upload_url, { method: "POST", body: form });
  } catch {
    // Network-level failure — worth another try.
    throw new UploadError("Network error while uploading", true);
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Only server-side hiccups are retried; a rejected file or signature won't
    // get better the second time.
    throw new UploadError(body?.message ?? `Upload failed (${res.status})`, res.status >= 500);
  }
  if (!body?.url || !body?.fileId) {
    throw new UploadError("ImageKit returned incomplete data", false);
  }
  return { url: body.url as string, publicId: body.fileId as string };
}

// Throws on failure — callers catch it and show their own toast.
export async function uploadImage(original: File, purpose: UploadPurpose): Promise<UploadedImage> {
  // Phone photos are 5–12 MB; nothing in Korner shows them that large. Shrinking
  // first makes the upload several times faster and keeps story pages light.
  // GIFs, small files and anything it can't improve come back unchanged.
  const file = await shrinkImage(original);

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`That image is too big — keep it under ${MAX_IMAGE_BYTES / 1024 / 1024}MB.`);
  }

  for (let attempt = 1; ; attempt++) {
    // A fresh signature every attempt: ImageKit treats the token as one-time,
    // so re-sending a used one can be refused as a replay.
    const signed = await getUploadSignature(purpose);

    if (!signed.ok) {
      // 404 = a backend that predates the signature endpoint → old flow.
      if (signed.status === 404) return uploadToCloudinary(file);
      throw new Error(signed.message);
    }
    if (signed.data.provider === "cloudinary") return uploadToCloudinary(file);

    try {
      return await uploadToImageKit(file, signed.data);
    } catch (err) {
      const retryable = err instanceof UploadError && err.retryable;
      if (!retryable || attempt >= MAX_ATTEMPTS) throw err;
      await sleep(600 * attempt);
    }
  }
}
