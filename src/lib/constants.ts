// Global constants for consistent labeling across the app

// UI Labels - use these everywhere to avoid divergence
export const JOB_BAG_LABEL = 'Job Bag';

// Duration constants
export const HALF_DAY_HOURS = 3;
export const FULL_DAY_HOURS = 6;

// Duration display labels
export const DURATION_LABELS = {
  half_day: `Half Day (${HALF_DAY_HOURS} hours)`,
  full_day: `Full Day (${FULL_DAY_HOURS} hours)`,
} as const;

// Short duration labels (without hours)
export const DURATION_LABELS_SHORT = {
  half_day: 'Half Day',
  full_day: 'Full Day',
} as const;

// Helper function to get duration label
export function getDurationLabel(duration: 'half_day' | 'full_day', short = false): string {
  return short ? DURATION_LABELS_SHORT[duration] : DURATION_LABELS[duration];
}
