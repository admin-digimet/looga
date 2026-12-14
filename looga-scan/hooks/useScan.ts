import { useAuthStore } from '@/lib/store/authStore';
import { useMutation, useQuery } from '@tanstack/react-query';

import { scanApi } from '@/lib/api/scan';
import { useScanStore } from '@/lib/store/scanStore';
import { storage } from '@/lib/store/mmkv';
import type { ScanRecord, ScanResult } from '@/types/scan';

const SCANNER_NAME_KEY = 'scanner_name';

export function useVerifyScan(eventId: string) {
  const actor=useAuthStore(s=>s.user?.id)
  return useMutation({
    networkMode:"always",
    mutationFn: (qrCode: string) => {
      const scannerName = storage.getString(SCANNER_NAME_KEY) ?? undefined;
      return scanApi.verify(qrCode, eventId, scannerName);
    },
    onSuccess: (result: ScanResult) => {
      if(actor!==useAuthStore.getState().user?.id || eventId!==useScanStore.getState().activeEvent?.id)return
      const record: ScanRecord = {
        id: Date.now().toString(),
        ticketId: result.ticketId ?? '',
        attendeeName: result.attendeeName ?? '',
        ticketType: result.ticketType ?? '',
        status: result.status,
        scannedAt: new Date().toISOString(),
      };
      useScanStore.getState().addScanRecord(record);
    },
  });
}

export function useVerifyById(eventId: string) {
  const actor=useAuthStore(s=>s.user?.id)
  return useMutation({
    networkMode:"always",
    mutationFn: (ticketId: string) => scanApi.verifyById(ticketId, eventId),
    onSuccess: (result: ScanResult) => {
      if(actor!==useAuthStore.getState().user?.id || eventId!==useScanStore.getState().activeEvent?.id)return
      if (result.attendeeName && result.status === 'valid') {
        const record: ScanRecord = {
          id: Date.now().toString(),
          ticketId: result.ticketId ?? '',
          attendeeName: result.attendeeName,
          ticketType: result.ticketType ?? '',
          status: result.status,
          scannedAt: new Date().toISOString(),
        };
        useScanStore.getState().addScanRecord(record);
      }
    },
  });
}

export function useScanHistory(eventId: string) {
  const actor=useAuthStore(s=>s.user?.id)
  const scope=useScanStore(s=>s.scope)
  return useQuery({
    gcTime:0, retry:false, refetchOnMount:"always",
    queryKey: [scope,actor,'scan-history', eventId],
    queryFn: () => scanApi.getHistory(eventId), enabled:!!scope&&!!eventId,
    staleTime: 0,
  });
}

export function useAttendees(eventId: string, search?: string) {
  const actor=useAuthStore(s=>s.user?.id)
  const scope=useScanStore(s=>s.scope)
  return useQuery({
    gcTime:0, retry:false, refetchOnMount:"always",
    queryKey: [scope,actor,'attendees', eventId, search],
    queryFn: () => scanApi.getAttendees(eventId, search),
    staleTime: 0,
    enabled: !!scope && !!search && search.length >= 2,
  });
}
