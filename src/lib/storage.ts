import { supabase } from "@/integrations/supabase/client";

export const EVIDENCE_TYPES = ["image/jpeg", "image/png", "application/pdf"];

export async function uploadEvidence(userId: string, folder: string, file: File) {
  if (!EVIDENCE_TYPES.includes(file.type)) throw new Error(`${file.name}: only JPG, PNG or PDF files are allowed`);
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
  const { error } = await supabase.storage.from("evidence").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

export async function openEvidence(path: string) {
  const { data, error } = await supabase.storage.from("evidence").createSignedUrl(path, 300);
  if (error) throw error;
  window.open(data.signedUrl, "_blank", "noopener");
}

/** Shrinks an image to a small JPEG data URL suitable for a profile picture. */
export function imageToAvatarDataUrl(file: File, size = 192): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Please choose an image"));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");
      if (!ctx) return reject(new Error("Could not process image"));
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => reject(new Error("Could not read image"));
    img.src = url;
  });
}
