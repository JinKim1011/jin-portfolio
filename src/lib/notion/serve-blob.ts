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

  if (!response.ok || !response.body) {
    throw new Error(`Blob image request failed with status ${response.status}`);
  }

  return new Response(response.body, {
    headers: {
      "Cache-Control": cacheControl,
      "Content-Type": contentType,
    },
  });
}
