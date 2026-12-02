export function hasBlobCredentials(): boolean {
  const hasReadWriteToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());

  const hasOidcCredentials = Boolean(
    process.env.VERCEL_OIDC_TOKEN?.trim() && process.env.BLOB_STORE_ID?.trim(),
  );

  return hasReadWriteToken || hasOidcCredentials;
}
