import { getStrings } from "../../i18n/strings";
import { h } from "../../core/ui/dom";
import type { LineState } from "./orders";
import { GOOD_LOOK, type GoodId } from "./goods";

export interface WarehouseHud {
  el: HTMLElement;
  needsEl: HTMLElement;
  setOrder(n: number, difficultyLabel: string): void;
  setLines(lines: readonly LineState[], nameOf: (good: GoodId) => string): void;
}

export function createWarehouseHud(onMenu: () => void): WarehouseHud {
  const strings = getStrings();
  const t = strings.warehouseMath;
  const order = h("div", { class: "hud-level wm-order" });
  const difficulty = h("div", { class: "hud-level wm-diff" });
  const needs = h("div", { class: "wm-needs", role: "status", "aria-live": "polite" });

  const menu = h(
    "button",
    { class: "btn hud-menu", type: "button", title: `${strings.menu} (Esc)` },
    h("span", { class: "hud-menu-icon", "aria-hidden": "true" }, "\u2630"),
    strings.menu,
  );
  menu.addEventListener("click", () => {
    menu.blur();
    onMenu();
  });

  const el = h(
    "div",
    { class: "hud wm-hud" },
    h(
      "div",
      { class: "hud-top" },
      h("div", { class: "hud-left" }, order, difficulty),
      h("div", { class: "hud-right" }, menu),
    ),
    needs,
  );

  return {
    el,
    needsEl: needs,
    setOrder: (n, difficultyLabel) => {
      order.textContent = t.order(n);
      difficulty.textContent = difficultyLabel;
    },
    setLines: (lines, nameOf) => {
      needs.replaceChildren(
        ...lines.map((line) => {
          const look = GOOD_LOOK[line.good];
          return h(
            "div",
            { class: "wm-need", style: `--good: ${look.color}` },
            h("span", { class: "wm-need-icon", "aria-hidden": "true" }, look.icon),
            h("span", { class: "wm-need-text" }, t.loadedOf(nameOf(line.good), line.loaded, line.need)),
          );
        }),
      );
    },
  };
}
