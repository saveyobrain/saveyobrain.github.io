import { getStrings } from "../../i18n/strings";
import { h } from "../../core/ui/dom";

export interface WarehouseHud {
  el: HTMLElement;
  setProgress(levelLabel: string, orderLabel: string, difficultyLabel: string): void;
}

export function createWarehouseHud(onMenu: () => void): WarehouseHud {
  const strings = getStrings();
  const level = h("div", { class: "hud-level wm-level" });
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
      h("div", { class: "hud-left" }, level, order, difficulty),
      h("div", { class: "hud-right" }, menu),
    ),
  );

  return {
    el,
    setProgress: (levelLabel, orderLabel, difficultyLabel) => {
      level.textContent = levelLabel;
      order.textContent = orderLabel;
      difficulty.textContent = difficultyLabel;
    },
  };
}
