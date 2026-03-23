interface PaginationParams {
  limit: number;
  offset: number;
}

interface PaginationOptions {
  defaultLimit?: number;
  maxLimit?: number;
}

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;
const DEFAULT_OFFSET = 0;

export function parsePaginationParams(
  searchParams: URLSearchParams,
  options?: PaginationOptions
): PaginationParams {
  const defaultLimit = options?.defaultLimit ?? DEFAULT_LIMIT;
  const maxLimit = options?.maxLimit;

  const rawLimit = searchParams.get('limit');
  const rawOffset = searchParams.get('offset');

  let limit = rawLimit ? parseInt(rawLimit, 10) : defaultLimit;
  let offset = rawOffset ? parseInt(rawOffset, 10) : DEFAULT_OFFSET;

  if (isNaN(limit) || limit <= 0) {
    limit = defaultLimit;
  }

  if (isNaN(offset) || offset < 0) {
    offset = DEFAULT_OFFSET;
  }

  const effectiveMax = maxLimit !== undefined ? Math.min(maxLimit, MAX_LIMIT) : MAX_LIMIT;
  if (limit > effectiveMax) {
    limit = effectiveMax;
  }

  return { limit, offset };
}
