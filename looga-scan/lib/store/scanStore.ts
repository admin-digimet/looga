import { create } from 'zustand';

import type { ScanEvent, ScanRecord } from '@/types/scan';

function computeCounts(history: ScanRecord[]) {
  let validCount = 0;
  let refusedCount = 0;
  for (const r of history) {
    if (r.status === 'valid') validCount++;
    else refusedCount++;
  }
  return { validCount, refusedCount };
}

interface ScanState {
  scope: string | null;
  activeEvent: ScanEvent | null;
  scanHistory: ScanRecord[];
  scanCount: number;
  refusedCount: number;
  isOffline: boolean;
  pendingSyncCount: number;
  setActiveEvent: (event: ScanEvent | null) => void;
  addScanRecord: (record: ScanRecord) => void;
  loadFromStorage: () => void;
  clearEvent: () => void;
  setOffline: (offline: boolean) => void;
  setPendingSyncCount: (count: number) => void;
}

export const useScanStore = create<ScanState>((set, get) => ({
  scope: null, activeEvent: null,
  scanHistory: [],
  scanCount: 0,
  refusedCount: 0,
  isOffline: false,
  pendingSyncCount: 0,

  // Old offline records stay quarantined. Never hydrate a previous identity.
  loadFromStorage: () => get().clearEvent(),
  setActiveEvent: (event) => set({scope:null,activeEvent:event,scanHistory:[],scanCount:0,refusedCount:0}),

  addScanRecord: (record) => {
    const { activeEvent, scanHistory } = get();
    if (!activeEvent) return; // pas d'event actif → on ne scanne pas
    const updated = [record, ...scanHistory];
    const { validCount, refusedCount } = computeCounts(updated);
    set({ scanHistory: updated, scanCount: validCount, refusedCount });
  },

  clearEvent: () => {
    set({ scope:null,activeEvent: null, scanHistory: [], scanCount: 0, refusedCount: 0 });
  },

  setOffline: (offline) => set({ isOffline: offline }),
  setPendingSyncCount: (count) => set({ pendingSyncCount: count }),
}));
