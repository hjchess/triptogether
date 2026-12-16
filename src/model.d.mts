export type Person = { id: string; name: string; group: string };
export type Line = {
  id: string;
  kind: "activity" | "stay" | "task" | "cost" | "transfer";
  title: string;
  date: string;
  end?: string;
  time?: string;
  place?: string;
  done?: boolean;
  owner?: string;
  amount?: string;
  currency?: string;
  rate?: string;
  payer?: string;
  weights?: Record<string, string>;
  recipient?: string;
  author?: string;
  version?: number;
};
export type Trip = {
  id: string;
  title: string;
  start: string;
  end: string;
  base: string;
  place: string;
  people: Person[];
  lines: Line[];
  games: boolean;
  theme?: string;
};
export function precision(currency: string): number;
export function shares(
  line: Line,
  base: string,
): { units: number; parts: [string, number][] };
export function ledger(
  trip: Trip,
  grouped?: boolean,
): {
  net: Map<string, number>;
  pay: [string, string, number][];
  total: number;
};
export function days(start: string, end: string): string[];
export const themes: string[];
export function suggest(place: string): string;
export function parseTrip(text: string): Trip;
export function valid(line: Line, t: Trip): void;
