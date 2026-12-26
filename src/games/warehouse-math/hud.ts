import { getStrings } from "../../i18n/strings";
import { h } from "../../core/ui/dom";

export interface WarehouseHud {
  el: HTMLElement;
  setOrder(n: number, difficultyLabel: string): void;
}

export function createWarehouseHud(onMenu: () => void): WarehouseHud {
  const strings = getStrings();
  const t = strings.warehouseMath;
  const order = h("div", { class: "hud-level wm-order" });
  const difficulty = h("div", { class: "hud-level wm-diff" });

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
  );

  return {
    el,
    setOrder: (n, difficultyLabel) => {
      order.textContent = t.order(n);
      difficulty.textContent = difficultyLabel;
    },
  };
}
