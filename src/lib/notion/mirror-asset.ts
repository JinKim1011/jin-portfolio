import { BlobPreconditionFailedError, put } from "@vercel/blob";
import {
  errorResponse,
  type ErrorResponseConfig,
} from "@/lib/utils/error-response";
import { getContentType } from "@/lib/notion/get-content-type";
import { serveBlob } from "@/lib/notion/serve-blob";
import { serveMirroredAsset } from "@/lib/notion/serve-mirrored-asset";

const MIRROR_ASSET_ERRORS = {
  assetNotFound: {
    message: "Asset not found",
    status: 404,
  },
  fetchFailed: {
    message: "Failed to fetch asset",
    status: 502,
  },
  mirrorFailed: {
    message: "Failed to mirror asset",
    status: 502,
  },
} satisfies Record<string, ErrorResponseConfig>;

export async function mirrorAsset(
  pathname: string,
  pageId: string,
  sourceUrl: string | null,
  defaultContentType: string,
  cacheControl: string,
  request?: Request,
): Promise<Response> {
  if (!sourceUrl) {
    return errorResponse(MIRROR_ASSET_ERRORS.assetNotFound);
  }

  try {
    const sourceResponse = await fetch(sourceUrl);

    if (!sourceResponse.ok || !sourceResponse.body) {
      console.error("Failed to fetch Notion asset", {
        pageId,
        status: sourceResponse.status,
      });

      return errorResponse(MIRROR_ASSET_ERRORS.fetchFailed);
    }

    const contentType = getContentType(sourceResponse, defaultContentType);

    let blob;

    try {
      blob = await put(pathname, sourceResponse.body, {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType,
        cacheControlMaxAge: 31536000,
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) {
        const mirroredAsset = await serveMirroredAsset(
          pathname,
          pageId,
          cacheControl,
          request,
        );

        if (mirroredAsset) return mirroredAsset;
      }

      throw error;
    }

    return serveBlob(blob.url, cacheControl, contentType, request);
  } catch (error) {
    console.error("Failed to mirror Notion asset", { pageId, error });

    return errorResponse(MIRROR_ASSET_ERRORS.mirrorFailed);
  }
}
