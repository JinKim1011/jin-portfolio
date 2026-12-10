import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import { getPublishedPage } from "@/lib/notion/published-page";
import { errorResponse } from "@/lib/utils/error-response";
import { serveMirroredAsset } from "@/lib/notion/serve-mirrored-asset";
import { mirrorAsset } from "@/lib/notion/mirror-asset";
import { hasBlobCredentials } from "@/lib/blob/blob-credentials";

type RouteContext = {
  params: Promise<{ pageId: string }>;
};

const COVER_CACHE_CONTROL = "public, max-age=31536000, immutable";
const DEFAULT_CONTENT_TYPE = "application/octet-stream";

function getCoverUrl(page: PageObjectResponse): string | null {
  if (!page.cover) return null;
  return page.cover.type === "external"
    ? page.cover.external.url
    : page.cover.file.url;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { pageId } = await params;
  const version = new URL(_request.url).searchParams.get("v");

  if (!hasBlobCredentials()) {
    return errorResponse("Vercel Blob is not configured", 503);
  }
  if (!version) {
    return errorResponse("Page version is required", 400);
  }

  const page = await getPublishedPage(pageId);

  if (page instanceof Response) return page;

  if (version !== page.last_edited_time) {
    return errorResponse("Page version is no longer current", 409);
  }

  const pathname = `notion/covers/${pageId}/${page.last_edited_time}`;
  const mirroredCover = await serveMirroredAsset(
    pathname,
    pageId,
    COVER_CACHE_CONTROL,
  );
  if (mirroredCover) return mirroredCover;

  const sourceUrl = getCoverUrl(page);
  return mirrorAsset(
    pathname,
    pageId,
    sourceUrl,
    DEFAULT_CONTENT_TYPE,
    COVER_CACHE_CONTROL,
  );
}
