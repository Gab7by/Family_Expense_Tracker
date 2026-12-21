import { describe, expect, it } from "vitest";
import { topWithOther } from "@/lib/chart-data";

const row = (i: number) => ({ categoryId: `c${i}`, name: `C${i}`, color: "#000", total: 100 - i, share: (100 - i) / 1000 });

describe("topWithOther", () => {
  it("keeps short lists as they are", () => {
    expect(topWithOther([row(1), row(2)], 5)).toHaveLength(2);
    expect(topWithOther([1, 2, 3, 4, 5, 6].map(row), 5)).toHaveLength(6);
  });
  it("folds the rest into one Other slice with the same total", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7, 8].map(row);
    const out = topWithOther(rows, 5);
    expect(out).toHaveLength(6);
    expect(out[5].name).toBe("Other (3 categories)");
    expect(out.reduce((s, r) => s + r.total, 0)).toBe(rows.reduce((s, r) => s + r.total, 0));
  });
});

import { cedisTick } from "@/lib/chart-data";

describe("cedisTick", () => {
  it("shows cedis compactly without duplicate-looking labels", () => {
    expect(cedisTick(0)).toBe("0");
    expect(cedisTick(35000)).toBe("350");
    expect(cedisTick(105000)).toBe("1.1k");
    expect(cedisTick(140000)).toBe("1.4k");
    expect(cedisTick(200000)).toBe("2k");
    expect(cedisTick(1250000)).toBe("13k");
  });
});
