import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import { getPublishedPage } from "@/lib/notion/published-page";
import {
  errorResponse,
  type ErrorResponseConfig,
} from "@/lib/utils/error-response";
import { serveMirroredAsset } from "@/lib/notion/serve-mirrored-asset";
import { mirrorAsset } from "@/lib/notion/mirror-asset";
import { hasBlobCredentials } from "@/lib/blob/blob-credentials";

type RouteContext = {
  params: Promise<{ pageId: string }>;
};

const ASCII_CACHE_CONTROL = "public, max-age=31536000, immutable";
const DEFAULT_CONTENT_TYPE = "application/octet-stream";

const ASCII_ERRORS = {
  blobNotConfigured: {
    message: "Vercel Blob is not configured",
    status: 503,
  },
  versionRequired: {
    message: "Page version is required",
    status: 400,
  },
  staleVersion: {
    message: "Page version is no longer current",
    status: 409,
  },
} satisfies Record<string, ErrorResponseConfig>;

function getAsciiCoverUrl(page: PageObjectResponse): string | null {
  const property = page.properties.asciiCover;

  if (property?.type !== "files") return null;

  const file = property.files[0];
  if (!file) return null;

  if (file.type === "file") return file.file.url;
  if (file.type === "external") return file.external.url;

  return null;
}

export async function GET(request: Request, { params }: RouteContext) {
  const { pageId } = await params;
  const version = new URL(request.url).searchParams.get("v");

  if (!hasBlobCredentials()) {
    return errorResponse(ASCII_ERRORS.blobNotConfigured);
  }

  if (!version) {
    return errorResponse(ASCII_ERRORS.versionRequired);
  }

  const page = await getPublishedPage(pageId);

  if (page instanceof Response) return page;

  if (version !== page.last_edited_time) {
    return errorResponse(ASCII_ERRORS.staleVersion);
  }

  const pathname = `notion/ascii-covers/${pageId}/${page.last_edited_time}`;

  const mirroredCover = await serveMirroredAsset(
    pathname,
    pageId,
    ASCII_CACHE_CONTROL,
  );
  if (mirroredCover) return mirroredCover;

  const sourceUrl = getAsciiCoverUrl(page);
  return mirrorAsset(
    pathname,
    pageId,
    sourceUrl,
    DEFAULT_CONTENT_TYPE,
    ASCII_CACHE_CONTROL,
  );
}
