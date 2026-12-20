import { describe, expect, it } from "vitest";
import { peso, pesoExact } from "@/lib/format";

describe("pesoExact", () => {
  it("shows every peso so a small bill visibly lands", () => {
    expect(pesoExact(946_954)).toBe("₱946,954");
    expect(peso(946_954)).toBe("₱947.0k");
  });
  it("still shortens huge fortunes and keeps the sign", () => {
    expect(pesoExact(12_500_000)).toBe("₱12.50M");
    expect(pesoExact(-1500)).toBe("-₱1,500");
  });
});
