import "server-only";

// The clinical date. Normally it is the real date. For the demo it can be moved
// forward, to act out a patient coming back to another hospital weeks later.
// Visit dates, lab ages, the 30-day repeat window and consent expiry all follow
// this clock. It only moves forward, so nothing on record ends up dated after
// "today"; Reset demo data puts it back.
//
// The offset lives in server memory: a server restart sets it back to 0.

import { addDays, daysBetween, todayInKolkata } from "./dates";
import { CareBridgeError } from "./errors";
import type { DemoClock, IsoDate } from "./types";

const MS_PER_DAY = 86_400_000;
const MAX_OFFSET_DAYS = 365;

const globalClock = globalThis as typeof globalThis & { __carebridgeClockOffsetDays?: number };

function offsetDays(): number {
  return globalClock.__carebridgeClockOffsetDays ?? 0;
}

/** The current moment on the clinical clock. */
export function clinicalNow(): Date {
  return new Date(Date.now() + offsetDays() * MS_PER_DAY);
}

export function getDemoClock(): DemoClock {
  const realToday = todayInKolkata();
  return {
    today: todayInKolkata(clinicalNow()),
    realToday,
    offsetDays: offsetDays(),
    maxDate: addDays(realToday, MAX_OFFSET_DAYS),
  };
}

/** Move the clinical date forward to `date`. */
export function moveDemoClock(date: IsoDate): DemoClock {
  const clock = getDemoClock();
  if (date < clock.today) {
    throw new CareBridgeError(
      "invalid_request",
      `The clock only moves forward. Reset demo data to go back to ${clock.realToday}.`,
    );
  }
  if (date > clock.maxDate) {
    throw new CareBridgeError("invalid_request", `The clock can move at most ${MAX_OFFSET_DAYS} days ahead.`);
  }
  globalClock.__carebridgeClockOffsetDays = daysBetween(clock.realToday, date);
  return getDemoClock();
}

export function resetDemoClock(): DemoClock {
  globalClock.__carebridgeClockOffsetDays = 0;
  return getDemoClock();
}
