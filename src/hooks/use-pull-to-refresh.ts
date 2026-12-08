import { useRef, useState } from 'react';

import { useTheme } from '@/hooks/use-theme';

// Only pass this callback to RefreshControl. Retry buttons call reload directly.
export function usePullToRefresh(reload: () => void | Promise<unknown>) {
  const theme = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const pending = useRef(false);

  async function onRefresh() {
    if (pending.current) return;
    pending.current = true;
    setRefreshing(true);
    try {
      await reload();
    } finally {
      pending.current = false;
      setRefreshing(false);
    }
  }

  return { refreshing, onRefresh, tintColor: theme.primary, colors: [theme.primary] };
}
