import { describe, expect, it } from "vitest";
import { emailSchema, lookupSchema, usernameSchema, yearSchema } from "@/lib/validation/inputs";

describe("lookup and year validation", () => {
  it("normalizes a valid login", () => expect(usernameSchema.parse(" Fixture-Dev ")).toBe("fixture-dev"));
  it.each(["", "-dev", "dev-", "dev--a", "x/y", "x".repeat(40)])("rejects username %j", (username) => {
    expect(usernameSchema.safeParse(username).success).toBe(false);
  });
  it("normalizes a public email with a plus tag", () => {
    expect(emailSchema.parse(" Owner+Git@Example.test ")).toBe("owner+git@example.test");
  });
  it.each(["x", "x@host", 'a"@example.test', "x@example.test in:name"])("rejects email %j", (email) => {
    expect(emailSchema.safeParse(email).success).toBe(false);
  });
  it("rejects mixed lookup payloads", () => {
    expect(lookupSchema.safeParse({ username: "dev", email: "owner@example.test" }).success).toBe(false);
  });

  const schema = yearSchema(new Date("2026-01-01T00:00:00Z"));
  it("defaults to the UTC year", () => expect(schema.parse(undefined)).toBe(2026));
  it("accepts a prior year", () => expect(schema.parse("2024")).toBe(2024));
  it.each(["2027", "2007", "", " 2024", "2024.5", "2e03"])("rejects year %j", (year) => {
    expect(schema.safeParse(year).success).toBe(false);
  });
});
