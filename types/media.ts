// What an image upload hands back. `publicId` is what the backend later needs to
// delete the file (an ImageKit fileId for new uploads, a Cloudinary public_id
// for old ones).
export type UploadedImage = { url: string; publicId: string };

// What each upload is for. Decides the folder the file lands in on ImageKit
// (the backend maps these to korner/stories, korner/newsletter, …) and whether
// the signature may be fetched without being logged in (avatar only — the
// signup page uploads a profile picture before the account exists).
export type UploadPurpose = "story" | "newsletter" | "push" | "avatar";

export type ImageKitSignature = {
  provider: "imagekit";
  upload_url: string;
  public_key: string;
  token: string;
  expire: number;
  signature: string;
  folder: string;
};

// Answer of the backend's signature endpoint. "cloudinary" means the backend
// has not switched yet: the browser keeps using its original unsigned upload.
export type UploadSignature = { provider: "cloudinary" } | ImageKitSignature;
