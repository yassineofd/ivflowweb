/**
 * IV Flow calculation core. Pure functions, no DOM, no network.
 *
 * Mirrors the Android app (lib/domain/infusion_calculator.dart and
 * lib/domain/input_validator.dart) so that the website and the app give the same
 * answers and reject the same input. Only displayed values are rounded; every
 * derived value is computed from the three inputs at full precision.
 */

export const LIMITS = Object.freeze({
  maxVolumeMl: 10000,
  maxVolumeDecimals: 2,
  maxHours: 168, // 7 days
  maxMinutes: 59,
  minDropFactor: 1,
  maxDropFactor: 100,
  /** Above this many drops/min a gravity drip is hard to count by eye. */
  hardToCountAbove: 200,
});

const DECIMAL = /^(\d+([.,]\d*)?|[.,]\d+)$/;
const INTEGER = /^\d+$/;

const ok = (value) => ({ ok: true, value });
const fail = (error) => ({ ok: false, error });

/** Accepts "500", "500.5" or "500,5". Rejects "1,000" so it is never read as 1. */
export function parseVolume(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') return fail('Enter the volume in ml.');
  if (!DECIMAL.test(text)) return fail('Enter a valid number, e.g. 500.');
  const sep = text.search(/[.,]/);
  if (sep >= 0 && text.length - sep - 1 > LIMITS.maxVolumeDecimals) {
    return fail('Use at most 2 decimals and no thousands separator (1000, not 1,000).');
  }
  const value = Number(text.replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return fail('Volume must be greater than 0 ml.');
  if (value > LIMITS.maxVolumeMl) return fail('Volume cannot exceed 10000 ml.');
  return ok(value);
}

/** One blank field counts as zero; two blank fields are incomplete. */
export function parseDuration(rawHours, rawMinutes) {
  const h = String(rawHours ?? '').trim();
  const m = String(rawMinutes ?? '').trim();
  if (h === '' && m === '') return fail('Enter the duration.');
  const hText = h === '' ? '0' : h;
  const mText = m === '' ? '0' : m;
  if (!INTEGER.test(hText) || !INTEGER.test(mText)) {
    return fail('Use whole, positive numbers for hours and minutes.');
  }
  const hours = Number(hText);
  const minutes = Number(mText);
  if (hours > LIMITS.maxHours) return fail('Hours cannot exceed 168.');
  if (minutes > LIMITS.maxMinutes) return fail('Minutes must be between 0 and 59.');
  const total = hours * 60 + minutes;
  if (total <= 0) return fail('Total duration must be greater than 0.');
  return ok(total);
}

export function parseDropFactor(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') return fail('Enter the drop factor.');
  const value = INTEGER.test(text) ? Number(text) : NaN;
  if (!Number.isInteger(value) || value < LIMITS.minDropFactor || value > LIMITS.maxDropFactor) {
    return fail('Enter a whole number from 1 to 100.');
  }
  return ok(value);
}

/**
 * @param {{volumeMl: number, durationMinutes: number, dropFactor: number}} input
 * Throws RangeError for values for which the formulas are meaningless.
 */
export function calculate({ volumeMl, durationMinutes, dropFactor }) {
  if (!Number.isFinite(volumeMl) || volumeMl <= 0) throw new RangeError('volumeMl must be > 0');
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new RangeError('durationMinutes must be > 0');
  }
  if (!Number.isFinite(dropFactor) || dropFactor <= 0) throw new RangeError('dropFactor must be > 0');

  const flowRateMlPerHour = (volumeMl * 60) / durationMinutes;
  const dropsPerMinute = (volumeMl * dropFactor) / durationMinutes;
  // Based on the unrounded drip rate: 500 ml / 4 h / 20 gtt/ml gives
  // 60 / 41.666... = 1.44 s, not 60 / 42 = 1.43 s.
  const dropIntervalSeconds = 60 / dropsPerMinute;
  const roundedDropsPerMinute = Math.round(dropsPerMinute);

  const advisories = [];
  if (dropsPerMinute > LIMITS.hardToCountAbove) {
    advisories.push(
      'This is a very fast drip rate that is difficult to count by eye. ' +
        'Re-check your entries and the tubing selected.',
    );
  }
  if (dropsPerMinute < 1) {
    advisories.push(
      'This is less than 1 drop per minute, which is impractical to verify by ' +
        'counting. Re-check your entries and the method of administration.',
    );
  }

  return {
    volumeMl,
    durationMinutes,
    dropFactor,
    flowRateMlPerHour,
    dropsPerMinute,
    roundedDropsPerMinute,
    dropIntervalSeconds,
    advisories,
  };
}

/** At most `decimals` decimal places, no trailing zeros: 125, 83.33. */
export function formatNumber(value, decimals = 2) {
  let text = value.toFixed(decimals);
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '');
  return text;
}

/** Never shows a positive quantity as zero. */
export function formatPositive(value) {
  const text = formatNumber(value);
  return text === '0' && value > 0 ? '<0.01' : text;
}

/** Whole drops per minute; "<1" rather than a misleading "0". */
export function formatDropsPerMinute(result) {
  return result.roundedDropsPerMinute === 0 ? '<1' : String(result.roundedDropsPerMinute);
}

export function formatInterval(seconds) {
  return seconds.toFixed(2);
}

export function formatDuration(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h === 0 ? `${m} min` : `${h} h ${String(m).padStart(2, '0')} min`;
}
