import test from "node:test";
import assert from "node:assert/strict";
import { shares, days, ledger, valid } from "../src/model.ts";
test("currency rounding always conserves integer units", () => {
  for (const [base, units] of [
    ["JPY", 1],
    ["AUD", 100],
    ["KWD", 1000],
  ]) {
    for (let n = 1; n <= 18; n++) {
      const weights = Object.fromEntries(
        Array.from({ length: n }, (_, i) => [String(i), String(i + 1)]),
      );
      const x = shares({ amount: "1", rate: "1", weights }, base);
      assert.equal(
        x.parts.reduce((s, p) => s + p[1], 0),
        units,
      );
    }
  }
});
test("partial participation, settlement and group net", () => {
  const t = {
    base: "AUD",
    people: ["a", "b", "c", "d"].map((id) => ({
      id,
      group: id < "c" ? "pair" : "",
    })),
    lines: [
      {
        kind: "cost",
        payer: "a",
        amount: "10000",
        rate: "0.01",
        weights: { a: "1", b: "1", c: "1" },
      },
    ],
  };
  assert.equal(ledger(t).net.get("d"), 0);
  assert.deepEqual(ledger(t, true).pay, [["c", "g:pair", 3333]]);
  t.lines.push({
    kind: "transfer",
    payer: "c",
    amount: "33.33",
    rate: "1",
    weights: { a: "1" },
  });
  assert.deepEqual(ledger(t, true).pay, []);
  assert.equal(ledger(t).total, 10000);
});
test("dates cross years and impossible ranges fail", () => {
  assert.equal(days("2026-12-31", "2027-01-01").length, 2);
  assert.throws(() => days("2026-12-31", "2026-12-01"));
  assert.throws(() =>
    valid(
      { title: "Stay", kind: "stay", date: "2026-12-31", end: "2026-12-31" },
      {},
    ),
  );
});
