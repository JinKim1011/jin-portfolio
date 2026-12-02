export function hasBlobCredentials(): boolean {
  return Boolean(process.env.BLOB_STORE_ID?.trim());
}
