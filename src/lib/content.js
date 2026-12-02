import { supabase } from "./supabase";

export const CONTENT_BUCKET = "rk7-media";
export const CONTENT_CATEGORIES = ["tools", "construction", "events"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const IMAGE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function requireClient() {
  if (!supabase) throw new Error("Supabase is not configured. Check the VITE_SUPABASE_URL and publishable key.");
  return supabase;
}

export function imageUrl(path) {
  if (!path || !supabase) return "";
  return supabase.storage.from(CONTENT_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function validateImage(file) {
  if (!file) return "Choose an image file.";
  if (!IMAGE_TYPES.has(file.type)) return `${file.name}: use JPEG, PNG, WebP, or AVIF.`;
  if (file.size > MAX_IMAGE_BYTES) return `${file.name}: each image must be 5 MB or smaller.`;
  return "";
}

export async function fetchContentEntries(category = null) {
  const client = requireClient();
  let request = client
    .from("content_entries")
    .select("id, category, description, created_at")
    .order("created_at", { ascending: false });
  if (category) request = request.eq("category", category);
  const { data: entries, error } = await request;
  if (error) throw error;
  if (!entries?.length) return [];

  const { data: images, error: imageError } = await client
    .from("content_images")
    .select("id, entry_id, image_path, sort_order, created_at")
    .in("entry_id", entries.map((entry) => entry.id))
    .order("sort_order", { ascending: true });
  if (imageError) throw imageError;

  const imagesByEntry = new Map();
  for (const image of images || []) {
    const group = imagesByEntry.get(image.entry_id) || [];
    group.push({ ...image, url: imageUrl(image.image_path) });
    imagesByEntry.set(image.entry_id, group);
  }

  return entries
    .map((entry) => ({ ...entry, images: imagesByEntry.get(entry.id) || [] }))
    .filter((entry) => entry.images.length > 0);
}

function storagePath(category, entryId, file) {
  const extension = IMAGE_EXTENSIONS[file.type];
  return `${category}/${entryId}/${crypto.randomUUID()}.${extension}`;
}

export async function removeContentFiles(paths) {
  const uniquePaths = [...new Set((paths || []).filter(Boolean))];
  if (!uniquePaths.length) return;
  const { error } = await requireClient().storage.from(CONTENT_BUCKET).remove(uniquePaths);
  if (error) throw error;
}

async function uploadFiles(category, entryId, files, onProgress = () => {}) {
  const client = requireClient();
  const uploaded = [];
  try {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const validationError = validateImage(file);
      if (validationError) throw new Error(validationError);
      const path = storagePath(category, entryId, file);
      const { error } = await client.storage.from(CONTENT_BUCKET).upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      uploaded.push(path);
      onProgress({ complete: index + 1, total: files.length, fileName: file.name });
    }
    return uploaded;
  } catch (error) {
    error.uploadedPaths = uploaded;
    throw error;
  }
}

export async function createContentEntry({ category, description, files, onProgress }) {
  const client = requireClient();
  if (!CONTENT_CATEGORIES.includes(category)) throw new Error("Choose a valid content category.");
  if (!files?.length) throw new Error("Add at least one image.");
  files.forEach((file) => {
    const validationError = validateImage(file);
    if (validationError) throw new Error(validationError);
  });

  const id = crypto.randomUUID();
  let uploadedPaths = [];
  try {
    uploadedPaths = await uploadFiles(category, id, files, onProgress);
    const { error: entryError } = await client.from("content_entries").insert({
      id,
      category,
      description: description.trim() || null,
    });
    if (entryError) throw entryError;

    const { error: imagesError } = await client.from("content_images").insert(
      uploadedPaths.map((image_path, sort_order) => ({ entry_id: id, image_path, sort_order })),
    );
    if (imagesError) throw imagesError;
    return id;
  } catch (error) {
    const { error: rollbackError } = await client.from("content_entries").delete().eq("id", id);
    const cleanupPaths = uploadedPaths.length ? uploadedPaths : error.uploadedPaths || [];
    try {
      await removeContentFiles(cleanupPaths);
    } catch (cleanupError) {
      error.cleanupError = cleanupError;
      error.cleanupPaths = cleanupPaths;
    }
    if (rollbackError) error.rollbackError = rollbackError;
    throw error;
  }
}

export async function updateContentEntry({ entry, description, imageOrder, onProgress }) {
  const client = requireClient();
  if (!imageOrder?.length) throw new Error("An entry must keep at least one image.");
  const newImages = imageOrder.filter((item) => item.kind === "new");
  newImages.forEach((item) => {
    const validationError = validateImage(item.file);
    if (validationError) throw new Error(validationError);
  });

  let uploadedPaths = [];
  let insertedRows = [];
  if (newImages.length) {
    try {
      uploadedPaths = await uploadFiles(entry.category, entry.id, newImages.map((item) => item.file), onProgress);
    } catch (error) {
      const partialPaths = error.uploadedPaths || [];
      if (partialPaths.length) {
        try { await removeContentFiles(partialPaths); }
        catch (cleanupError) { error.cleanupPaths = partialPaths; error.cleanupError = cleanupError; }
      }
      throw error;
    }
    const rows = newImages.map((item, index) => ({
      entry_id: entry.id,
      image_path: uploadedPaths[index],
      sort_order: 100000 + index,
    }));
    const { data, error } = await client.from("content_images").insert(rows).select("id, image_path");
    if (error) {
      try { await removeContentFiles(uploadedPaths); } catch (cleanupError) { error.cleanupError = cleanupError; }
      throw error;
    }
    insertedRows = data || [];
  }

  const existingIds = new Set(imageOrder.filter((item) => item.kind === "existing").map((item) => item.image.id));
  const removedImages = entry.images.filter((image) => !existingIds.has(image.id));
  const rollbackNewImages = async () => {
    if (insertedRows.length) {
      await client.from("content_images").delete().in("id", insertedRows.map((row) => row.id));
    }
    if (uploadedPaths.length) await removeContentFiles(uploadedPaths);
  };

  const { error: descriptionError } = await client
    .from("content_entries")
    .update({ description: description.trim() || null })
    .eq("id", entry.id);
  if (descriptionError) {
    try { await rollbackNewImages(); } catch (cleanupError) { descriptionError.cleanupError = cleanupError; }
    throw descriptionError;
  }

  if (removedImages.length) {
    const { error: deleteError } = await client
      .from("content_images")
      .delete()
      .in("id", removedImages.map((image) => image.id));
    if (deleteError) {
      try { await rollbackNewImages(); } catch (cleanupError) { deleteError.cleanupError = cleanupError; }
      throw deleteError;
    }
  }

  const insertedByPath = new Map(insertedRows.map((row) => [row.image_path, row.id]));
  for (let index = 0; index < imageOrder.length; index += 1) {
    const item = imageOrder[index];
    if (item.kind !== "existing") continue;
    const { error } = await client.from("content_images").update({ sort_order: 200000 + index }).eq("id", item.image.id);
    if (error) throw error;
  }
  for (let sort_order = 0; sort_order < imageOrder.length; sort_order += 1) {
    const item = imageOrder[sort_order];
    const imageId = item.kind === "existing" ? item.image.id : insertedByPath.get(uploadedPaths[newImages.indexOf(item)]);
    const { error } = await client.from("content_images").update({ sort_order }).eq("id", imageId);
    if (error) throw error;
  }

  let cleanupError = null;
  try {
    await removeContentFiles(removedImages.map((image) => image.image_path));
  } catch (error) {
    cleanupError = error;
  }
  return { cleanupPaths: cleanupError ? removedImages.map((image) => image.image_path) : [] };
}

export async function deleteContentEntry(entry) {
  const client = requireClient();
  const { error } = await client.from("content_entries").delete().eq("id", entry.id);
  if (error) throw error;
  const paths = entry.images.map((image) => image.image_path);
  try {
    await removeContentFiles(paths);
    return [];
  } catch {
    return paths;
  }
}
