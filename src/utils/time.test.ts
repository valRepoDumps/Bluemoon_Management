import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getDateStruct,
  getFormattedDate,
  getFormattedDateTime,
  getISOStringFromNow,
  getToday,
  getTodayISOString,
  isDateOnlyFormat,
  isFutureDate,
  isValidDate,
  toDate,
} from "./time";

// Freeze "now" so every time-dependent assertion is deterministic.
const NOW = "2026-12-15T12:00:00.000Z";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getTodayISOString / getToday", () => {
  it("returns the current time as an ISO timestamp", () => {
    expect(getTodayISOString()).toBe(NOW);
  });

  it("returns only the date part (UTC)", () => {
    expect(getToday()).toBe("2026-12-15");
  });

  it("uses the UTC day, not the local day", () => {
    vi.setSystemTime(new Date("2026-12-15T23:30:00.000Z"));
    expect(getToday()).toBe("2026-12-15");
  });
});

describe("getISOStringFromNow", () => {
  it("adds seconds to now", () => {
    expect(getISOStringFromNow(60)).toBe("2026-12-15T12:01:00.000Z");
    expect(getISOStringFromNow(60 * 60 * 24)).toBe("2026-12-16T12:00:00.000Z");
  });

  it("returns now for 0 seconds", () => {
    expect(getISOStringFromNow(0)).toBe(NOW);
  });

  it("supports negative values (the past)", () => {
    expect(getISOStringFromNow(-3600)).toBe("2026-12-15T11:00:00.000Z");
  });

  it("supports fractional seconds", () => {
    expect(getISOStringFromNow(0.5)).toBe("2026-12-15T12:00:00.500Z");
  });
});

describe("isDateOnlyFormat", () => {
  it.each(["2026-12-15", "0001-01-01", "2026-02-31"])("accepts %s (shape only)", (value) => {
    expect(isDateOnlyFormat(value)).toBe(true);
  });

  it.each([
    "",
    "2026-1-5",
    "26-12-15",
    "2026/12/15",
    "2026-12-15T08:30:45.123Z",
    " 2026-12-15",
    "2026-12-15 ",
    "not-a-date",
  ])("rejects %j", (value) => {
    expect(isDateOnlyFormat(value)).toBe(false);
  });
});

describe("getDateStruct", () => {
  it("returns midnight UTC for the given date", () => {
    expect(getDateStruct("2026-12-15").toISOString()).toBe("2026-12-15T00:00:00.000Z");
  });

  it("returns an Invalid Date for garbage", () => {
    expect(Number.isNaN(getDateStruct("not-a-date").getTime())).toBe(true);
  });
});

describe("isValidDate", () => {
  it.each(["2026-12-15", "2024-02-29", "2000-02-29", "1999-12-31"])("accepts %s", (value) => {
    expect(isValidDate(value)).toBe(true);
  });

  it.each([
    ["non-leap Feb 29", "2023-02-29"],
    ["century non-leap Feb 29", "1900-02-29"],
    ["Feb 30", "2020-02-30"],
    ["Feb 31", "2026-02-31"],
    ["month 13", "2026-13-01"],
    ["month 00", "2026-00-10"],
    ["day 00", "2026-12-00"],
    ["day 32", "2026-12-32"],
    ["April 31", "2026-04-31"],
    ["garbage", "not-a-date"],
    ["empty string", ""],
    ["timestamp", "2026-12-14T08:30:45.123Z"],
    ["unpadded", "2026-1-5"],
    ["leading space", " 2026-12-15"],
  ])("rejects %s (%j)", (_label, value) => {
    expect(isValidDate(value)).toBe(false);
  });
});

describe("isFutureDate", () => {
  describe("date-only strings (interpreted as 00:00 UTC)", () => {
    it("is true for a later day", () => {
      expect(isFutureDate("2026-12-16")).toBe(true);
      expect(isFutureDate("2099-01-01")).toBe(true);
    });

    it("is false for today, because midnight UTC has already passed", () => {
      expect(isFutureDate("2026-12-15")).toBe(false);
    });

    it("is false for past days", () => {
      expect(isFutureDate("2026-12-14")).toBe(false);
      expect(isFutureDate("1992-08-15")).toBe(false);
    });

    it("fails closed (false) for impossible dates", () => {
      expect(isFutureDate("2099-02-30")).toBe(false);
      expect(isFutureDate("2099-13-01")).toBe(false);
    });
  });

  describe("ISO timestamps", () => {
    it("is true when after now", () => {
      expect(isFutureDate("2026-12-15T12:00:00.001Z")).toBe(true);
      expect(isFutureDate("2026-12-16T00:00:00.000Z")).toBe(true);
    });

    it("is false when equal to now", () => {
      expect(isFutureDate(NOW)).toBe(false);
    });

    it("is false when before now (expired session)", () => {
      expect(isFutureDate("2026-12-15T11:59:59.999Z")).toBe(false);
      expect(isFutureDate("2026-12-14T08:30:45.123Z")).toBe(false);
    });

    it("respects timezone offsets", () => {
      // 13:00+07:00 == 06:00Z, which is before 12:00Z
      expect(isFutureDate("2026-12-15T13:00:00.000+07:00")).toBe(false);
      // 21:00+07:00 == 14:00Z, which is after 12:00Z
      expect(isFutureDate("2026-12-15T21:00:00.000+07:00")).toBe(true);
    });
  });

  describe("Date objects", () => {
    it("compares the Date directly", () => {
      expect(isFutureDate(new Date("2026-12-15T12:00:01.000Z"))).toBe(true);
      expect(isFutureDate(new Date(NOW))).toBe(false);
      expect(isFutureDate(new Date("2026-12-15T11:00:00.000Z"))).toBe(false);
    });

    it("is false for an Invalid Date", () => {
      expect(isFutureDate(new Date("nope"))).toBe(false);
    });
  });

  describe("invalid input fails closed", () => {
    it.each(["", "not-a-date", "garbage-2099"])("returns false for %j", (value) => {
      expect(isFutureDate(value)).toBe(false);
    });
  });
});

describe("toDate", () => {
  it("keeps only the date part of an ISO timestamp", () => {
    expect(toDate("2026-12-15T08:30:45.123Z")).toBe("2026-12-15");
  });

  it("leaves a date-only string unchanged", () => {
    expect(toDate("2026-12-15")).toBe("2026-12-15");
  });
});

describe("getFormattedDate", () => {
  it("converts y-m-d to d/m/y", () => {
    expect(getFormattedDate("2026-12-15")).toBe("15/12/2026");
    expect(getFormattedDate("1992-08-05")).toBe("05/08/1992");
  });

  it("returns the fallback when the input is not a date", () => {
    expect(getFormattedDate("2026-12")).toBe("Chưa cập nhật");
    expect(getFormattedDate("garbage")).toBe("Chưa cập nhật");
    expect(getFormattedDate("")).toBe("Chưa cập nhật");
  });

  it("uses a custom fallback when provided", () => {
    expect(getFormattedDate("garbage", "N/A")).toBe("N/A");
    expect(getFormattedDate(null, "")).toBe("");
  });
});

describe("getFormattedDateTime", () => {
  it("formats a valid ISO timestamp with vi-VN locale preserving hour, minute, day, month, and year", () => {
    const input = "2026-12-15T08:30:45.123Z";
    const expected = new Date(input).toLocaleString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    expect(getFormattedDateTime(input)).toBe(expected);
  });

  it("returns the fallback for invalid or non-datetime inputs", () => {
    expect(getFormattedDateTime("2026-12-15")).toBe("Chưa cập nhật");
    expect(getFormattedDateTime("garbage")).toBe("Chưa cập nhật");
    expect(getFormattedDateTime("")).toBe("Chưa cập nhật");
    expect(getFormattedDateTime(null)).toBe("Chưa cập nhật");
  });

  it("uses a custom fallback when provided", () => {
    expect(getFormattedDateTime("garbage", "N/A")).toBe("N/A");
    expect(getFormattedDateTime(undefined, "")).toBe("");
  });
});