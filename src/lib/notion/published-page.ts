import { isNotionClientError } from "@notionhq/client";
import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import { notion, notionDataSourceId } from "@/lib/notion";
import {
  errorResponse,
  type ErrorResponseConfig,
} from "@/lib/utils/error-response";

const PUBLISHED_PAGE_ERRORS = {
  notionNotConfigured: {
    message: "Notion is not configured",
    status: 503,
  },
  dataSourceNotConfigured: {
    message: "Notion data source is not configured",
    status: 503,
  },
  pageNotFound: {
    message: "Notion page not found",
    status: 404,
  },
  unauthorizedPage: {
    message: "Unauthorized page",
    status: 404,
  },
  publishedPageNotFound: {
    message: "Published page not found",
    status: 404,
  },
  retrievalFailed: {
    message: "Failed to retrieve page",
    status: 502,
  },
} satisfies Record<string, ErrorResponseConfig>;

export async function getPublishedPage(
  pageId: string,
): Promise<PageObjectResponse | Response> {
  if (!notion) return errorResponse(PUBLISHED_PAGE_ERRORS.notionNotConfigured);
  if (!notionDataSourceId) {
    return errorResponse(PUBLISHED_PAGE_ERRORS.dataSourceNotConfigured);
  }

  try {
    const response = await notion.pages.retrieve({ page_id: pageId });

    if (!("properties" in response)) {
      return errorResponse(PUBLISHED_PAGE_ERRORS.pageNotFound);
    }

    if (
      response.parent.type !== "data_source_id" ||
      response.parent.data_source_id !== notionDataSourceId
    ) {
      return errorResponse(PUBLISHED_PAGE_ERRORS.unauthorizedPage);
    }

    const published = response.properties.published;
    if (published?.type !== "checkbox" || !published.checkbox) {
      return errorResponse(PUBLISHED_PAGE_ERRORS.publishedPageNotFound);
    }

    return response;
  } catch (error) {
    if (isNotionClientError(error) && error.code === "object_not_found") {
      return errorResponse(PUBLISHED_PAGE_ERRORS.pageNotFound);
    }

    console.error("Failed to retrieve Notion page", {
      pageId,
      error,
    });
    return errorResponse(PUBLISHED_PAGE_ERRORS.retrievalFailed);
  }
}
