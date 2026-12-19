import { BlobNotFoundError, head } from "@vercel/blob";
import {
  errorResponse,
  type ErrorResponseConfig,
} from "@/lib/utils/error-response";
import { serveBlob } from "@/lib/notion/serve-blob";

const MIRRORED_ASSET_ERRORS = {
  checkFailed: {
    message: "Failed to check mirrored asset",
    status: 502,
  },
} satisfies Record<string, ErrorResponseConfig>;

export async function serveMirroredAsset(
  pathname: string,
  pageId: string,
  cacheControl: string,
  request?: Request,
): Promise<Response | null> {
  try {
    const blob = await head(pathname);
    return serveBlob(blob.url, cacheControl, blob.contentType, request);
  } catch (error) {
    if (error instanceof BlobNotFoundError) {
      return null;
    }

    console.error("Failed to check mirrored asset", { pageId, error });
    return errorResponse(MIRRORED_ASSET_ERRORS.checkFailed);
  }
}
