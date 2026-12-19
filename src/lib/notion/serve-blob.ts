export async function serveBlob(
  url: string,
  cacheControl: string,
  contentType: string,
  request?: Request,
): Promise<Response> {
  const upstreamHeaders = new Headers();
  const range = request?.headers.get("range");
  const ifRange = request?.headers.get("if-range");

  if (range) upstreamHeaders.set("range", range);
  if (ifRange) upstreamHeaders.set("if-range", ifRange);

  const response = await fetch(url, { headers: upstreamHeaders });

  if (!response.body || (!response.ok && response.status !== 416)) {
    throw new Error(`Blob image request failed with status ${response.status}`);
  }

  const headers = new Headers();
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", cacheControl);
  headers.set("Content-Type", contentType);
  headers.set("Vary", "Range");

  for (const header of [
    "content-length",
    "content-range",
    "etag",
    "last-modified",
  ]) {
    const value = response.headers.get(header);
    if (value) headers.set(header, value);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
