import { isNotionClientError } from "@notionhq/client";
import type { BlockObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import { hasBlobCredentials } from "@/lib/blob/blob-credentials";
import { notion } from "@/lib/notion";
import { getPublishedPage } from "@/lib/notion/published-page";
import { mirrorAsset } from "@/lib/notion/mirror-asset";
import { serveMirroredAsset } from "@/lib/notion/serve-mirrored-asset";
import {
  errorResponse,
  type ErrorResponseConfig,
} from "@/lib/utils/error-response";

type RouteContext = {
  params: Promise<{ pageId: string; blockId: string }>;
};

const POST_VIDEO_CACHE_CONTROL = "public, max-age=31536000, immutable";
const DEFAULT_CONTENT_TYPE = "application/octet-stream";

const POST_VIDEO_ERRORS = {
  blobNotConfigured: {
    message: "Vercel Blob is not configured",
    status: 503,
  },
  notionNotConfigured: {
    message: "Notion is not configured",
    status: 503,
  },
  versionRequired: {
    message: "Post video version is required",
    status: 400,
  },
  videoNotFound: {
    message: "Post video not found",
    status: 404,
  },
  staleVersion: {
    message: "Post video version is no longer current",
    status: 409,
  },
  unauthorizedVideo: {
    message: "Unauthorized post video",
    status: 404,
  },
  retrievalFailed: {
    message: "Failed to retrieve post video",
    status: 502,
  },
} satisfies Record<string, ErrorResponseConfig>;

export async function GET(request: Request, { params }: RouteContext) {
  const { pageId, blockId } = await params;
  const version = new URL(request.url).searchParams.get("v");

  if (!hasBlobCredentials()) {
    return errorResponse(POST_VIDEO_ERRORS.blobNotConfigured);
  }

  if (!version) {
    return errorResponse(POST_VIDEO_ERRORS.versionRequired);
  }

  if (!notion) {
    return errorResponse(POST_VIDEO_ERRORS.notionNotConfigured);
  }

  const page = await getPublishedPage(pageId);

  if (page instanceof Response) return page;

  let block: BlockObjectResponse;

  try {
    const response = await notion.blocks.retrieve({ block_id: blockId });

    if (!("type" in response)) {
      return errorResponse(POST_VIDEO_ERRORS.videoNotFound);
    }

    block = response;
  } catch (error) {
    if (isNotionClientError(error) && error.code === "object_not_found") {
      return errorResponse(POST_VIDEO_ERRORS.videoNotFound);
    }

    console.error("Failed to retrieve post video block", {
      pageId,
      blockId,
      error,
    });

    return errorResponse(POST_VIDEO_ERRORS.retrievalFailed);
  }

  if (block.type !== "video" || block.in_trash || block.video.type !== "file") {
    return errorResponse(POST_VIDEO_ERRORS.videoNotFound);
  }

  if (version !== block.last_edited_time) {
    return errorResponse(POST_VIDEO_ERRORS.staleVersion);
  }

  if (block.parent.type !== "page_id" || block.parent.page_id !== page.id) {
    return errorResponse(POST_VIDEO_ERRORS.unauthorizedVideo);
  }

  const pathname = `notion/post-videos/${pageId}/${blockId}/${block.last_edited_time}`;

  const mirroredVideo = await serveMirroredAsset(
    pathname,
    blockId,
    POST_VIDEO_CACHE_CONTROL,
    request,
  );

  if (mirroredVideo) return mirroredVideo;

  return mirrorAsset(
    pathname,
    blockId,
    block.video.file.url,
    DEFAULT_CONTENT_TYPE,
    POST_VIDEO_CACHE_CONTROL,
    request,
  );
}
