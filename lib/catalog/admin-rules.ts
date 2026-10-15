export type AdminCatalogEntity = "artists" | "albums" | "tracks";
export type EditableCatalogStatus = "DRAFT" | "PUBLISHED" | "HIDDEN";

export function catalogSlugBase(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 180).replace(/-+$/g, "");
}

export function canChangeCatalogStatus(entity: AdminCatalogEntity, current: string, next: EditableCatalogStatus) {
  if (current === next) return true;
  if (entity === "tracks" && current === "TAKEN_DOWN") return false;
  return true;
}

export function canDeleteCatalogRecord(status: string) {
  return status === "DRAFT" || status === "HIDDEN";
}
