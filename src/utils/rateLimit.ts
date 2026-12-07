const STORAGE_KEY = 'genzcode_booking_rate_limit_v1';
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const COOLDOWN_MS = 30 * 1000; // 30 seconds between submissions
const MAX_SUBMISSIONS_IN_WINDOW = 3;

interface RateLimitState {
  timestamps: number[];
}

function readTimestamps(): number[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RateLimitState;
    if (!Array.isArray(parsed.timestamps)) return [];
    const now = Date.now();
    return parsed.timestamps.filter(
      (ts) => typeof ts === 'number' && Number.isFinite(ts) && now - ts < WINDOW_MS
    );
  } catch {
    return [];
  }
}

function writeTimestamps(timestamps: number[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ timestamps }));
  } catch {
    // Ignore storage failures in private browsing modes
  }
}

export function checkClientBookingRateLimit(): {
  allowed: boolean;
  retryAfterSeconds: number;
  message?: string;
} {
  const now = Date.now();
  const recent = readTimestamps();

  if (recent.length > 0) {
    const lastAttempt = recent[recent.length - 1];
    const elapsedSinceLast = now - lastAttempt;
    if (elapsedSinceLast < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - elapsedSinceLast) / 1000);
      return {
        allowed: false,
        retryAfterSeconds: waitSec,
        message: `Please wait ${waitSec} seconds before sending another booking, or tap "Send via WhatsApp" below.`,
      };
    }
  }

  if (recent.length >= MAX_SUBMISSIONS_IN_WINDOW) {
    const oldestInWindow = recent[0];
    const waitMs = Math.max(1000, WINDOW_MS - (now - oldestInWindow));
    const waitMins = Math.ceil(waitMs / 60000);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(waitMs / 1000),
      message: `Submission limit reached. Please wait about ${waitMins} minute${waitMins > 1 ? 's' : ''} before submitting again, or send via WhatsApp.`,
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordClientBookingAttempt() {
  const recent = readTimestamps();
  recent.push(Date.now());
  writeTimestamps(recent);
}
