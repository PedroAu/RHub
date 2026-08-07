export interface QuotaMeasurement {
  dbBytesUsed: number;
  storageBytesUsed: number;
  dbLimitBytes: number;
  storageLimitBytes: number;
  estimatedDbDelta: number;
  estimatedStorageDelta: number;
  guardRatio: number;
}

export type QuotaDecision = 'allow' | 'pause' | 'quota_blocked' | 'unknown';

export function decideQuota(measurement?: QuotaMeasurement): QuotaDecision {
  if (!measurement) return 'unknown';
  if (!Number.isFinite(measurement.guardRatio) || measurement.guardRatio <= 0 || measurement.guardRatio > 1) return 'unknown';
  const dbAfter = measurement.dbBytesUsed + measurement.estimatedDbDelta;
  const storageAfter = measurement.storageBytesUsed + measurement.estimatedStorageDelta;
  const dbGuard = measurement.dbLimitBytes * measurement.guardRatio;
  const storageGuard = measurement.storageLimitBytes * measurement.guardRatio;
  if (dbAfter > measurement.dbLimitBytes || storageAfter > measurement.storageLimitBytes) return 'quota_blocked';
  if (dbAfter > dbGuard || storageAfter > storageGuard) return 'pause';
  return 'allow';
}

export function assertQuotaAllowed(measurement?: QuotaMeasurement): void {
  const decision = decideQuota(measurement);
  if (decision !== 'allow') throw new Error(`quota_${decision}`);
}
