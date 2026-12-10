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

const POST_IMAGE_CACHE_CONTROL = "public, max-age=31536000, immutable";
const DEFAULT_CONTENT_TYPE = "application/octet-stream";

const POST_IMAGE_ERRORS = {
  blobNotConfigured: {
    message: "Vercel Blob is not configured",
    status: 503,
  },
  notionNotConfigured: {
    message: "Notion is not configured",
    status: 503,
  },
  versionRequired: {
    message: "Post image version is required",
    status: 400,
  },
  imageNotFound: {
    message: "Post image not found",
    status: 404,
  },
  staleVersion: {
    message: "Post image version is no longer current",
    status: 409,
  },
  unauthorizedImage: {
    message: "Unauthorized post image",
    status: 404,
  },
  retrievalFailed: {
    message: "Failed to retrieve post image",
    status: 502,
  },
} satisfies Record<string, ErrorResponseConfig>;

export async function GET(request: Request, { params }: RouteContext) {
  const { pageId, blockId } = await params;
  const version = new URL(request.url).searchParams.get("v");

  if (!hasBlobCredentials()) {
    return errorResponse(POST_IMAGE_ERRORS.blobNotConfigured);
  }

  if (!version) {
    return errorResponse(POST_IMAGE_ERRORS.versionRequired);
  }

  if (!notion) {
    return errorResponse(POST_IMAGE_ERRORS.notionNotConfigured);
  }

  const page = await getPublishedPage(pageId);

  if (page instanceof Response) return page;

  let block: BlockObjectResponse;

  try {
    const response = await notion.blocks.retrieve({ block_id: blockId });

    if (!("type" in response)) {
      return errorResponse(POST_IMAGE_ERRORS.imageNotFound);
    }

    block = response;
  } catch (error) {
    if (isNotionClientError(error) && error.code === "object_not_found") {
      return errorResponse(POST_IMAGE_ERRORS.imageNotFound);
    }

    console.error("Failed to retrieve post image block", {
      pageId,
      blockId,
      error,
    });

    return errorResponse(POST_IMAGE_ERRORS.retrievalFailed);
  }

  if (block.type !== "image" || block.in_trash || block.image.type !== "file") {
    return errorResponse(POST_IMAGE_ERRORS.imageNotFound);
  }

  if (version !== block.last_edited_time) {
    return errorResponse(POST_IMAGE_ERRORS.staleVersion);
  }

  if (block.parent.type !== "page_id" || block.parent.page_id !== page.id) {
    return errorResponse(POST_IMAGE_ERRORS.unauthorizedImage);
  }

  const pathname = `notion/post-images/${pageId}/${blockId}/${block.last_edited_time}`;

  const mirroredImage = await serveMirroredAsset(
    pathname,
    blockId,
    POST_IMAGE_CACHE_CONTROL,
  );

  if (mirroredImage) return mirroredImage;

  return mirrorAsset(
    pathname,
    blockId,
    block.image.file.url,
    DEFAULT_CONTENT_TYPE,
    POST_IMAGE_CACHE_CONTROL,
  );
}
