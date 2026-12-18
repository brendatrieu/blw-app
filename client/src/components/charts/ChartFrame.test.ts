// Ledger 1187: the hidden data table widened pages sideways. `sr-only` on a
// <table> does not clip it (a table box ignores the 1px width and the
// overflow clip), so its caption kept its full width: a recipe page measured
// 336 px wide in a 320 px window. `sr-only` sits on a wrapping div instead.
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChartDataTable, ChartFrame } from "./ChartFrame.js";

const table = { columns: ["Date", "Stars"], rows: [{ header: "Nov 14", cells: ["4"] }] };

describe("ChartDataTable (ledger 1187)", () => {
  it("clips the table inside an sr-only div, and the table itself carries no class", () => {
    expect(renderToString(createElement(ChartDataTable, { caption: "Mila's ratings of Sweet Potato Lentil Patties", table }))).toBe(
      '<div class="sr-only"><table><caption>Mila&#x27;s ratings of Sweet Potato Lentil Patties</caption>' +
        '<thead><tr><th scope="col">Date</th><th scope="col">Stars</th></tr></thead>' +
        '<tbody><tr><th scope="row">Nov 14</th><td>4</td></tr></tbody></table></div>',
    );
  });

  it("every chart's table goes through it: ChartFrame renders the same wrapper", () => {
    const html = renderToString(createElement(ChartFrame, { title: "T", summary: "S", viewBox: "0 0 10 10", table, children: null }));
    expect(html).toContain('<div class="sr-only"><table><caption>T</caption>');
    expect(html).not.toMatch(/<table [^>]*class=/);
  });
});
