'use client';

import { useEffect, useState, useCallback } from 'react';
import { ApiError } from '@/utils/api';

interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: ApiError | null;
}

interface UseApiOptions {
  skip?: boolean;
  cache?: boolean;
  cacheTime?: number;
}

const cache = new Map<string, { data: unknown; timestamp: number }>();

export function useApi<T>(
  fetcher: () => Promise<T>,
  key: string,
  options: UseApiOptions = {}
): UseApiState<T> {
  const { skip = false, cache: useCache = true, cacheTime = 5 * 60 * 1000 } = options;
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: !skip,
    error: null,
  });

  useEffect(() => {
    if (skip) return;

    let isMounted = true;

    const fetchData = async () => {
      // Check cache
      if (useCache && cache.has(key)) {
        const cached = cache.get(key)!;
        if (Date.now() - cached.timestamp < cacheTime) {
          if (isMounted) {
            setState({
              data: cached.data as T,
              loading: false,
              error: null,
            });
          }
          return;
        }
      }

      if (isMounted) {
        setState((prev) => ({ ...prev, loading: true, error: null }));
      }

      try {
        const data = await fetcher();
        if (isMounted) {
          setState({
            data,
            loading: false,
            error: null,
          });

          // Cache result
          if (useCache) {
            cache.set(key, { data, timestamp: Date.now() });
          }
        }
      } catch (err) {
        if (isMounted) {
          const error = err instanceof ApiError ? err : new ApiError(String(err));
          setState({
            data: null,
            loading: false,
            error,
          });
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [fetcher, key, skip, useCache, cacheTime]);

  return state;
}

export function useMutation<T, V>(
  mutator: (data: V) => Promise<T>
) {
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
  });

  const mutate = useCallback(
    async (data: V) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const result = await mutator(data);
        setState({
          data: result,
          loading: false,
          error: null,
        });
        return result;
      } catch (err) {
        const error = err instanceof ApiError ? err : new ApiError(String(err));
        setState({
          data: null,
          loading: false,
          error,
        });
        throw error;
      }
    },
    [mutator]
  );

  return { ...state, mutate };
}

export function clearApiCache(key?: string): void {
  if (key) {
    cache.delete(key);
  } else {
    cache.clear();
  }
}
