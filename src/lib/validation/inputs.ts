import { z } from "zod";
import { MIN_YEAR } from "@/lib/analytics/calendar";

export const usernameSchema = z.string().trim().min(1).max(39)
  .regex(/^[a-z\d]+(?:-[a-z\d]+)*$/i).transform((login) => login.toLowerCase());

export const emailSchema = z.string().trim().max(254).pipe(z.email())
  .transform((email) => email.toLowerCase());

export const lookupSchema = z.union([
  z.strictObject({ username: usernameSchema }),
  z.strictObject({ email: emailSchema }),
]);

export function yearSchema(now: Date) {
  return z.string().regex(/^\d{4}$/).transform(Number)
    .pipe(z.number().int().min(MIN_YEAR).max(now.getUTCFullYear()))
    .default(now.getUTCFullYear());
}
