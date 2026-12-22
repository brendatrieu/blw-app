// Ledger 1188: deleting the account forgets the lists' filters and search
// text with the query cache, before the sign-out that follows.
import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ order: [] as string[] }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ clear: () => h.order.push("queryClient.clear") }),
  useMutation: (options: object) => options,
}));
vi.mock("../../lib/entryState.js", () => ({ clearEntryState: () => h.order.push("clearEntryState") }));
vi.mock("../../lib/persister.js", () => ({ clearPersistedQueryCache: () => Promise.resolve() }));
vi.mock("../../lib/usage/track.js", () => ({ discardUsage: () => Promise.resolve() }));
vi.mock("../babies/useActiveBaby.js", () => ({ ACTIVE_BABY_STORAGE_KEY: "blw.activeBabyId" }));
vi.mock("./api.js", () => ({}));

import { useDeleteAccount } from "./hooks.js";

it("clears the entry state next to the query cache", () => {
  (useDeleteAccount() as unknown as { onSuccess: () => void }).onSuccess();
  expect(h.order).toEqual(["queryClient.clear", "clearEntryState"]);
});
