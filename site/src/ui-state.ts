import { INITIAL, type Filters } from './search/filters.ts';
import type { SortKey } from './search/sort.ts';

// Filters and sort choices outlive a view but not the page: memory only, not in the URL (search-cards/AC-20, AC-21).
export const ui: { filters: Filters; sort: { browse?: SortKey; search?: SortKey }; lastQuery: string } = { filters: INITIAL, sort: {}, lastQuery: '' };
