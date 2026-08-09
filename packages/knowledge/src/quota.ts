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

export interface QuotaReservation {
  dbBytes: number;
  storageBytes: number;
  releasedDbBytes: number;
  releasedStorageBytes: number;
}

export function reserveQuota(measurement: QuotaMeasurement | undefined, dbBytes: number, storageBytes = 0): QuotaReservation {
  if (!measurement || !Number.isFinite(dbBytes) || !Number.isFinite(storageBytes) || dbBytes < 0 || storageBytes < 0) throw new Error('quota_unknown');
  const decision = decideQuota({ ...measurement, estimatedDbDelta: dbBytes, estimatedStorageDelta: storageBytes });
  if (decision !== 'allow') throw new Error(`quota_${decision}`);
  return { dbBytes, storageBytes, releasedDbBytes: 0, releasedStorageBytes: 0 };
}

/** Re-check the live measurement before each batch; reservations are fail-closed. */
export function revalidateQuota(measurement: QuotaMeasurement | undefined, reservation: QuotaReservation): QuotaDecision {
  if (!measurement) return 'unknown';
  return decideQuota({ ...measurement, estimatedDbDelta: reservation.dbBytes - reservation.releasedDbBytes, estimatedStorageDelta: reservation.storageBytes - reservation.releasedStorageBytes });
}

/** Return unused reservation after a batch commits (or all bytes after a rollback). */
export function compensateQuota(reservation: QuotaReservation, actualDbBytes: number, actualStorageBytes = 0): QuotaReservation {
  if (!Number.isFinite(actualDbBytes) || !Number.isFinite(actualStorageBytes) || actualDbBytes < 0 || actualStorageBytes < 0) throw new Error('quota_invalid_actual_delta');
  return { ...reservation, releasedDbBytes: Math.max(reservation.releasedDbBytes, reservation.dbBytes - actualDbBytes), releasedStorageBytes: Math.max(reservation.releasedStorageBytes, reservation.storageBytes - actualStorageBytes) };
}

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
