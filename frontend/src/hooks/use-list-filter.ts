import { useMemo, useState } from 'react';

interface UseListFilterOptions<T> {
  items: T[];
  searchText: (item: T) => string;
  categoryOf: (item: T) => string;
}

export function useListFilter<T>({
  items,
  searchText,
  categoryOf,
}: UseListFilterOptions<T>) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const item of items) {
      seen.add(categoryOf(item));
    }
    return Array.from(seen);
  }, [items, categoryOf]);

  const results = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category && categoryOf(item) !== category) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return searchText(item).toLowerCase().includes(normalizedQuery);
    });
  }, [items, query, category, categoryOf, searchText]);

  const reset = () => {
    setQuery('');
    setCategory(null);
  };

  return {
    query,
    setQuery,
    category,
    setCategory,
    categories,
    results,
    reset,
  };
}
