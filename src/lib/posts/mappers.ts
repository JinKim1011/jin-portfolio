import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import type { Post } from "@/types/post";
import { hasBlobCredentials } from "@/lib/blob/blob-credentials";
import {
  readTitle,
  readRichText,
  readCheckbox,
  readUrl,
  readDate,
  readMultiSelect,
  normalizeCategories,
  readCover,
  hasAsciiCover,
} from "./properties";

export function mapNotionPageToPost(page: PageObjectResponse): Post {
  const hasBlobStorage = hasBlobCredentials();

  return {
    id: page.id,
    slug: readRichText(page, "slug"),
    title: readTitle(page, "title"),
    cover: page.cover
      ? hasBlobStorage
        ? `/api/media/cover/${encodeURIComponent(page.id)}?v=${encodeURIComponent(page.last_edited_time)}`
        : readCover(page)
      : null,
    excerpt: readRichText(page, "sub-title"),
    categories: normalizeCategories(readMultiSelect(page, "category")),
    publishedAt: readDate(page, "time"),
    published: readCheckbox(page, "published"),
    external: readCheckbox(page, "external"),
    externalUrl: readUrl(page, "link"),
    asciiCover:
      hasBlobStorage && hasAsciiCover(page)
        ? `/api/media/ascii/${encodeURIComponent(page.id)}?v=${encodeURIComponent(page.last_edited_time)}`
        : null,
  };
}
