import { useAuthStore } from '@/lib/store/authStore';
import { useQuery } from '@tanstack/react-query';

import { eventsApi } from '@/lib/api/events';

export function useEvents() {
  const actor=useAuthStore(s=>s.user?.id)
  return useQuery({
    gcTime:0, retry:false,
    queryKey: [process.env.EXPO_PUBLIC_SUPABASE_URL,actor,'scan-events'],
    queryFn: () => eventsApi.getAll(),
    staleTime: 0,
    refetchInterval: 1000 * 60 * 2,
  });
}
