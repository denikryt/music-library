/**
 * Shared catalog query helpers.
 *
 * These helpers preserve one consistent contract for sorting, tag filtering,
 * pagination, and payload normalization across tracks, albums, and review.
 */

/**
 * Convert one date-like value into a comparable timestamp.
 */
function extractTimestamp(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  const time = date.getTime();
  return Number.isFinite(time) ? time : null;
}

/**
 * Sort one item list by `added_at` with a deterministic `_id` tie-breaker.
 */
function sortItemsByAddedAt(items, order = "desc") {
  if (!Array.isArray(items)) {
    return [];
  }

  const normalizedOrder = order === "asc" ? "asc" : "desc";
  const copy = items.slice();

  copy.sort((a, b) => {
    const tsA = extractTimestamp(a?.added_at);
    const tsB = extractTimestamp(b?.added_at);

    if (tsA === tsB) {
      const idA = a?._id ? String(a._id) : "";
      const idB = b?._id ? String(b._id) : "";
      return normalizedOrder === "asc" ? idA.localeCompare(idB) : idB.localeCompare(idA);
    }

    if (tsA === null) {
      return 1;
    }
    if (tsB === null) {
      return -1;
    }

    return normalizedOrder === "asc" ? tsA - tsB : tsB - tsA;
  });

  return copy;
}

/**
 * Parse tag filter query parameters into a normalized selection object.
 */
function parseTagFilters(query = {}) {
  const raw = query.tags ?? query["tags[]"];
  let tags = [];

  // Axios/browser clients may serialize arrays either as repeated `tags`
  // values, a comma-separated `tags` string, or bracketed `tags[]` params.
  // The API accepts all of them so collection filtering cannot depend on one
  // client-side serializer detail.
  if (Array.isArray(raw)) {
    tags = raw.flatMap((tag) => (typeof tag === "string" ? tag.split(",") : [tag]));
  } else if (typeof raw === "string" && raw.length) {
    tags = raw.split(",");
  }

  const normalizedTags = Array.from(new Set(
    tags
      .map((tag) => (typeof tag === "string" ? tag.trim() : ""))
      .filter(Boolean),
  ));

  const untaggedParam = query.untagged;
  const includeUntagged = (
    untaggedParam === true
    || untaggedParam === "true"
    || untaggedParam === "1"
  );

  return {
    tags: normalizedTags,
    includeUntagged,
  };
}

/**
 * Normalize item tags with one legacy fallback for data still carrying `tag`.
 */
function normalizeItemTags(item) {
  if (!item || typeof item !== "object") {
    return [];
  }

  const arrayTags = Array.isArray(item.tags) ? item.tags : [];
  const normalized = arrayTags
    .map((tag) => {
      if (tag === undefined || tag === null) {
        return "";
      }
      return String(tag).trim();
    })
    .filter(Boolean);

  if (!normalized.length && typeof item.tag === "string") {
    const fallback = item.tag.trim();
    if (fallback) {
      normalized.push(fallback);
    }
  }

  return normalized;
}

/**
 * Apply tag and untagged filters to one item list.
 */
function applyTagFiltersToItems(items, filters) {
  if (!filters || (!filters.tags.length && !filters.includeUntagged)) {
    return Array.isArray(items) ? items : [];
  }

  const list = Array.isArray(items) ? items : [];
  return list.filter((item) => {
    const tags = normalizeItemTags(item);
    const isUntagged = tags.length === 0;
    const hasAllSelectedTags = filters.tags.length
      ? filters.tags.every((tag) => tags.includes(tag))
      : false;

    if (filters.tags.length && filters.includeUntagged) {
      return isUntagged || hasAllSelectedTags;
    }
    if (filters.tags.length) {
      return hasAllSelectedTags;
    }
    return filters.includeUntagged ? isUntagged : true;
  });
}

/**
 * Mark whether one item already has Discord publication metadata.
 */
function isItemPublished(item) {
  if (!item || typeof item !== "object") {
    return false;
  }

  return Boolean(
    (item.published || item.Published)
    || item.discordThreadId
    || item.discordThreadUrl
  );
}

/**
 * Attach a stable `isPublished` flag to each item in one list.
 */
function attachPublishedFlag(items) {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.map((item) => ({
    ...item,
    isPublished: isItemPublished(item),
  }));
}

/**
 * Build one paginated collection payload for the API.
 */
function buildCollectionApiResponse({ query = {}, items, key, sort = "desc" }) {
  const pageSize = 50;
  const sortedItems = sortItemsByAddedAt(items, sort === "asc" ? "asc" : "desc");
  const total = sortedItems.length;
  const pageNum = Math.max(1, parseInt(query.page, 10) || 1);
  const pageItems = sortedItems.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  return {
    [key]: pageItems,
    total,
    page: pageNum,
  };
}

/**
 * Normalize mutable item payload fields before persistence.
 */
function normalizeMutableItemPayload(rawData = {}) {
  const data = { ...rawData };
  if (typeof data.tags === "string") {
    data.tags = data.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  }
  return data;
}

/**
 * Merge tag-only document slices into one sorted unique tag list.
 */
function collectUniqueTags(documents = []) {
  const tags = new Set();
  documents.forEach((item) => {
    (item.tags || []).forEach((tag) => tags.add(tag));
  });
  return [...tags];
}

module.exports = {
  applyTagFiltersToItems,
  attachPublishedFlag,
  buildCollectionApiResponse,
  collectUniqueTags,
  extractTimestamp,
  isItemPublished,
  normalizeItemTags,
  normalizeMutableItemPayload,
  parseTagFilters,
  sortItemsByAddedAt,
};
