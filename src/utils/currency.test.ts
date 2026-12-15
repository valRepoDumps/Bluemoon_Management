import { describe, expect, it } from "vitest";
import { getFormattedCurrency } from "./currency";

describe("getFormattedCurrency", () => {
  it("formats zero", () => {
    expect(getFormattedCurrency(0)).toBe("0 đ");
  });

  it("does not add separators below 1000", () => {
    expect(getFormattedCurrency(5)).toBe("5 đ");
    expect(getFormattedCurrency(999)).toBe("999 đ");
  });

  it("uses a dot as the thousands separator (vi-VN)", () => {
    expect(getFormattedCurrency(1000)).toBe("1.000 đ");
    expect(getFormattedCurrency(120000)).toBe("120.000 đ");
    expect(getFormattedCurrency(1234567)).toBe("1.234.567 đ");
  });

  it("handles the largest Postgres INTEGER", () => {
    expect(getFormattedCurrency(2_147_483_647)).toBe("2.147.483.647 đ");
  });

  it("formats negative amounts", () => {
    expect(getFormattedCurrency(-5000)).toBe("-5.000 đ");
  });

  it("uses a comma as the decimal separator (vi-VN)", () => {
    expect(getFormattedCurrency(1234.5)).toBe("1.234,5 đ");
  });

  it("ends with the đ symbol after a regular space", () => {
    expect(getFormattedCurrency(100)).toMatch(/ đ$/);
  });
});