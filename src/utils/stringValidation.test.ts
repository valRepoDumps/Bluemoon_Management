import { describe, expect, it } from "vitest";
import {
  containsLetter,
  containsNumber,
  isEmpty,
  isPositiveInteger,
  isValidEmail,
  isValidPhoneNumber,
} from "./stringValidation";

describe("isPositiveInteger", () => {
  // Note: despite the name, "0" passes. It means "non-negative integer digits only".
  it.each(["0", "1", "42", "007", "2147483647", "99999999999999999999"])("accepts %j", (value) => {
    expect(isPositiveInteger(value)).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["negative", "-1"],
    ["explicit plus", "+1"],
    ["decimal", "1.5"],
    ["thousands separator", "1,000"],
    ["exponent", "1e3"],
    ["leading space", " 1"],
    ["trailing space", "1 "],
    ["letters", "abc"],
    ["mixed", "12a"],
    ["trailing newline", "12\n"],
  ])("rejects %s (%j)", (_label, value) => {
    expect(isPositiveInteger(value)).toBe(false);
  });
});

describe("isValidPhoneNumber", () => {
  it.each([
    "0909123456",
    "+84909123456",
    "+84 909 123 456",
    "(028) 3822-1234",
    "028.3822.1234",
    "1234567", // minimum length: 7
    "1".repeat(20), // maximum length: 20
  ])("accepts %j", (value) => {
    expect(isValidPhoneNumber(value)).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["too short (6)", "123456"],
    ["too long (21)", "1".repeat(21)],
    ["letters", "abc-invalid"],
    ["digits with letters", "090912345a"],
    ["unsupported symbol", "0909#123456"],
    ["slash", "0909/123456"],
  ])("rejects %s (%j)", (_label, value) => {
    expect(isValidPhoneNumber(value)).toBe(false);
  });
});

describe("isValidEmail", () => {
  it.each([
    "user@example.com",
    "first.last@example.co.uk",
    "user+tag@example.com",
    "a@b.co",
    "  user@example.com  ", // trimmed before validation
  ])("accepts %j", (value) => {
    expect(isValidEmail(value)).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
    ["no @", "user.example.com"],
    ["no domain", "user@"],
    ["no local part", "@example.com"],
    ["no TLD", "user@example"],
    ["trailing dot only", "user@example."],
    ["double @", "user@@example.com"],
    ["space in local part", "us er@example.com"],
    ["space in domain", "user@exa mple.com"],
  ])("rejects %s (%j)", (_label, value) => {
    expect(isValidEmail(value)).toBe(false);
  });
});

describe("containsNumber", () => {
  it.each(["abc1", "1", "a1b2", "Mật khẩu 9", "!@#0"])("is true for %j", (value) => {
    expect(containsNumber(value)).toBe(true);
  });

  it.each(["", "abc", "!@#$", "   ", "Mật khẩu"])("is false for %j", (value) => {
    expect(containsNumber(value)).toBe(false);
  });
});

describe("containsLetter", () => {
  it.each(["a", "Z", "abc123", "123a", "Nguyễn"])("is true for %j", (value) => {
    expect(containsLetter(value)).toBe(true);
  });

  it.each(["", "123", "!@#$", "   "])("is false for %j", (value) => {
    expect(containsLetter(value)).toBe(false);
  });

  // Documents current behavior: only ASCII A-Z / a-z count as letters.
  it("does not treat letters outside ASCII as letters", () => {
    expect(containsLetter("ễ")).toBe(false);
    expect(containsLetter("đ")).toBe(false);
  });
});

describe("isEmpty", () => {
  it.each(["", " ", "   ", "\t", "\n", " \t\n "])("is true for %j", (value) => {
    expect(isEmpty(value)).toBe(true);
  });

  it.each(["a", " a ", "0", "-", "đ"])("is false for %j", (value) => {
    expect(isEmpty(value)).toBe(false);
  });

  it("is true for null/undefined at runtime", () => {
    expect(isEmpty(undefined as unknown as string)).toBe(true);
    expect(isEmpty(null as unknown as string)).toBe(true);
  });
});