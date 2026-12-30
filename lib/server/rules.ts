// The server's rules about time and limits, in one place.

// A student's last click may reach us a moment after the end time, because of network delay.
export const GRACE_MS = 15_000;

// A student may start at most this many tests per hour (stops a runaway script from filling the database).
export const MAX_STARTS_PER_HOUR = 20;

export const MAX_BODY_BYTES = 64 * 1024;

export const deadlinePassed = (endsAt: number, now: number): boolean => now > endsAt + GRACE_MS;
