// Ledger 1185b: GET /api/preferences 401'd (a console error) on every
// signed-out page. The query is asked only once a session exists.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  session: { data: null as unknown, isPending: true },
  options: [] as Record<string, unknown>[],
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useQuery: (options: Record<string, unknown>) => {
    h.options.push(options);
    return options;
  },
}));
vi.mock("../../lib/auth.js", () => ({ useSession: () => h.session }));

import { fetchPreferences } from "./api.js";
import { preferenceKeys, usePreferences } from "./hooks.js";

beforeEach(() => {
  h.options.length = 0;
});

describe("usePreferences (ledger 1185b)", () => {
  it("is not asked while the session loads, nor signed out", () => {
    for (const session of [
      { data: null, isPending: true },
      { data: null, isPending: false },
      { data: undefined, isPending: false },
    ]) {
      h.session = session;
      usePreferences();
    }
    expect(h.options.map((options) => options.enabled)).toEqual([false, false, false]);
  });

  it("signed in: the same query as before, now enabled", () => {
    h.session = { data: { user: { id: "u1" }, session: { id: "s1" } }, isPending: false };
    usePreferences();
    expect(h.options).toEqual([
      { queryKey: preferenceKeys.all(), queryFn: fetchPreferences, staleTime: 5 * 60_000, enabled: true },
    ]);
  });
});
