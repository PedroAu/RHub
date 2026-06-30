import { renderHook, waitFor } from '@testing-library/react';
import { useApi } from '@/hooks/useApi';
import { ApiError } from '@/utils/api';

describe('useApi', () => {
  it('should fetch data successfully', async () => {
    const mockData = { id: 1, name: 'Test' };
    const fetcher = jest.fn().mockResolvedValue(mockData);

    const { result } = renderHook(() => useApi(fetcher, 'test-key'));

    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toEqual(mockData);
    expect(result.current.error).toBeNull();
    expect(fetcher).toHaveBeenCalled();
  });

  it('should handle errors', async () => {
    const error = new ApiError('Test error');
    const fetcher = jest.fn().mockRejectedValue(error);

    const { result } = renderHook(() => useApi(fetcher, 'test-key'));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeDefined();
  });

  it('should skip fetch when skip is true', () => {
    const fetcher = jest.fn();

    renderHook(() => useApi(fetcher, 'test-key', { skip: true }));

    expect(fetcher).not.toHaveBeenCalled();
  });

  it('should use cache when enabled', async () => {
    const mockData = { id: 1 };
    const fetcher = jest.fn().mockResolvedValue(mockData);

    const { result: result1 } = renderHook(() =>
      useApi(fetcher, 'cache-key', { cache: true, cacheTime: 60000 })
    );

    await waitFor(() => {
      expect(result1.current.data).toEqual(mockData);
    });

    // Second call should use cache
    const { result: result2 } = renderHook(() =>
      useApi(fetcher, 'cache-key', { cache: true, cacheTime: 60000 })
    );

    await waitFor(() => {
      expect(result2.current.data).toEqual(mockData);
    });

    // Fetcher should only be called once (cache hit on second)
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
