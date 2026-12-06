// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import LockCountdown, { closesOn } from "./LockCountdown";

afterEach(cleanup);

describe("the close date on league tiles", () => {
  it("shows a date in IST, never a running countdown", () => {
    expect(closesOn("2027-01-14T10:00:00+05:30")).toBe("Closes 14 Jan");
    expect(closesOn("2027-01-13T20:00:00Z")).toBe("Closes 14 Jan"); // 01:30 IST on the 14th
    const lockAt = new Date(Date.now() + 45 * 86_400_000).toISOString();
    const view = render(<LockCountdown lockAt={lockAt} compact />);
    expect(view.container.textContent).toMatch(/^Closes \d{1,2} [A-Z][a-z]{2}$/);
  });
});
