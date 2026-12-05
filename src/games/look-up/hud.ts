import { getStrings } from "../../i18n/strings";
import { h } from "../../core/ui/dom";
import { SHIELD_MAX } from "./shieldLayers";

export interface LookUpHud {
  el: HTMLElement;
  setWave(wave: number): void;
  setScore(score: number): void;
  setHealth(percent: number): void;
  setShields(percent: number): void;
  setDifficulty(text: string): void;
}

function meter(kind: "health" | "shield", title: string): {
  row: HTMLElement;
  fill: HTMLElement;
  label: HTMLElement;
} {
  const fill = h("div", { class: "lup-meter-fill" });
  const label = h("span", { class: "lup-meter-label" });
  const row = h(
    "div",
    { class: `lup-meter lup-${kind}`, title },
    h("div", { class: "lup-meter-track", "aria-hidden": "true" }, fill),
    label,
  );
  return { row, fill, label };
}

/** Wave and score stay up top. Health and shield are bars at the bottom-left of the play view. */
export function createLookUpHud(onMenu: () => void): LookUpHud {
  const strings = getStrings();
  const t = strings.lookUp;

  const wave = h("div", { class: "hud-level lup-wave" });
  const score = h("div", { class: "hud-solves lup-score" });
  const difficulty = h("div", { class: "hud-level lup-diff" });
  const health = meter("health", t.healthLabel);
  const shield = meter("shield", t.shieldLabel);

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
    { class: "hud lup-hud" },
    h(
      "div",
      { class: "hud-top" },
      h("div", { class: "hud-left" }, wave, difficulty, score),
      h("div", { class: "hud-right" }, menu),
    ),
    h("div", { class: "lup-meters" }, health.row, shield.row),
  );

  return {
    el,
    setWave: (n) => {
      wave.textContent = t.wave(n);
    },
    setScore: (n) => {
      score.textContent = t.score(n);
    },
    setHealth: (n) => {
      const clamped = Math.max(0, Math.min(100, n));
      health.fill.style.width = `${clamped}%`;
      health.label.textContent = t.health(Math.round(n));
      health.row.classList.toggle("critical", n <= 25);
    },
    setShields: (n) => {
      const clamped = Math.max(0, Math.min(SHIELD_MAX, n));
      shield.fill.style.width = `${(clamped / SHIELD_MAX) * 100}%`;
      shield.label.textContent = t.shields(Math.round(n));
      shield.row.classList.toggle("empty", n <= 0);
    },
    setDifficulty: (text) => {
      difficulty.textContent = text;
    },
  };
}
