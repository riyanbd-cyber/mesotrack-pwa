import type { CheckIn } from "@/lib/checkins";
import { check } from "@/lib/coach";
import { SIDES, type Side } from "@/lib/silhouette";
import { createClient } from "@/lib/supabase/client";

export type Pictures = Record<Side, Blob>;

/** Every picture has the same size and shape, so weeks line up next to each other. */
const WIDTH = 720;
const HEIGHT = 960;
const HOUR = 3600;

const bucket = () => createClient().storage.from("checkin-photos");
const files = (folder: string) => SIDES.map((side) => `${folder}/${side}.jpg`);

/** Cuts the middle out in the outline's shape. Drawing it again also drops hidden details such as the location. */
export async function toPicture(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const w = Math.min(width, (height * WIDTH) / HEIGHT);
  const h = (w * HEIGHT) / WIDTH;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas.getContext("2d")!.drawImage(source, (width - w) / 2, (height - h) / 2, w, h, 0, 0, WIDTH, HEIGHT);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't save the picture."))), "image/jpeg", 0.82)
  );
}
export async function fileToPicture(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  try {
    return await toPicture(image, image.width, image.height);
  } finally {
    image.close();
  }
}

/** Sends all four and returns their folder. Nothing is left behind when one fails. */
export async function uploadPictures(uid: string, linkId: string, pictures: Pictures): Promise<string> {
  const folder = `${uid}/${linkId}/${crypto.randomUUID()}`;
  const sent = await Promise.all(
    SIDES.map((side) => bucket().upload(`${folder}/${side}.jpg`, pictures[side], { contentType: "image/jpeg", cacheControl: "3600" }))
  );
  if (sent.some((r) => r.error)) {
    await removePictures(folder);
    throw new Error("Your pictures didn't upload. Check your connection and try again.");
  }
  return folder;
}
export async function removePictures(folder: string): Promise<boolean> {
  return !(await bucket().remove(files(folder)).catch(() => ({ error: true }))).error;
}

/** Private addresses that stop working after an hour, by file. */
export async function pictureLinks(checkIns: CheckIn[]): Promise<Record<string, string>> {
  const paths = checkIns.flatMap((c) => (c.photos ? files(c.photos) : []));
  if (!paths.length) return {};
  const { data, error } = await bucket().createSignedUrls(paths, HOUR);
  if (error) throw new Error("Couldn't load the pictures. Check your connection and try again.");
  return Object.fromEntries(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}

/** A client deletes one week's pictures. The weight and answers stay. */
export async function deletePictures(checkIn: CheckIn) {
  if (!checkIn.photos || !(await removePictures(checkIn.photos))) throw new Error("Couldn't delete them. Check your connection and try again.");
  check(await createClient().rpc("forget_checkin_photos", { p_id: checkIn.id }));
}

/** Before an account goes, everything in its folder goes too. */
export async function deleteAllPictures(uid: string) {
  const fail = () => new Error("Couldn't delete your check-in pictures. Check your connection and try again.");
  const inside = async (folder: string) => {
    const { data, error } = await bucket().list(folder, { limit: 1000 });
    if (error) throw fail();
    return data.map((d) => `${folder}/${d.name}`);
  };
  for (const coaching of await inside(uid)) {
    for (const folder of await inside(coaching)) if (!(await removePictures(folder))) throw fail();
  }
}
