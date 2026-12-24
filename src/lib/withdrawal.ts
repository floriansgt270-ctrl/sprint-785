import { addDays, parisDay } from "./dates";

export const WITHDRAWAL_DAYS = 14;
/** Until the end of the 14th day after the purchase, Paris time. */
export const withdrawable = (p: { status: string; createdAt: Date }, now: Date) =>
  p.status === "paid" && parisDay(now) <= addDays(parisDay(p.createdAt), WITHDRAWAL_DAYS);
