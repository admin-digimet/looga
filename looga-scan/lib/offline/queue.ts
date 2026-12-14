// Legacy MMKV entries are quarantined. No reader, writer or replay path.
export interface OfflineScanRecord {
  qrValue: string;
  eventId: string;
  scannerName: string;
  scannedAt: string; // ISO timestamp
  status: 'valid' | 'already_used' | 'invalid';
}
