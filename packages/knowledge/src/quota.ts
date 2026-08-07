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
  const numericValues = [measurement.dbBytesUsed, measurement.storageBytesUsed, measurement.dbLimitBytes, measurement.storageLimitBytes, measurement.estimatedDbDelta, measurement.estimatedStorageDelta, measurement.guardRatio];
  if (numericValues.some((value) => !Number.isFinite(value) || value < 0) || measurement.guardRatio <= 0 || measurement.guardRatio > 1 || measurement.dbLimitBytes <= 0 || measurement.storageLimitBytes <= 0) return 'unknown';
  const dbAfter = measurement.dbBytesUsed + measurement.estimatedDbDelta;
  const storageAfter = measurement.storageBytesUsed + measurement.estimatedStorageDelta;
  const dbGuard = measurement.dbLimitBytes * measurement.guardRatio;
  const storageGuard = measurement.storageLimitBytes * measurement.guardRatio;
  if (dbAfter > measurement.dbLimitBytes || storageAfter > measurement.storageLimitBytes) return 'quota_blocked';
  if (dbAfter >= dbGuard || storageAfter >= storageGuard) return 'pause';
  return 'allow';
}

export function assertQuotaAllowed(measurement?: QuotaMeasurement): void {
  const decision = decideQuota(measurement);
  if (decision !== 'allow') throw new Error(`quota_${decision}`);
}
