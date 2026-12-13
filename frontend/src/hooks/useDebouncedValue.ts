import { useEffect, useState } from 'react';

/**
 * Delays a fast-changing value (e.g. a search box) so the API is not hit on
 * every keystroke. The timeout callback owns the setState, never the effect
 * body, which keeps the render path predictable.
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
