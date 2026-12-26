import type { GameContext, GameInstance, GameRuntime, StartOptions } from "../../core/game";
import { createKeyboard, type InputEvent } from "../../core/input";
import { createRng } from "../../core/math/rng";
import type { Difficulty } from "../../core/difficulty";
import { loadProgress, updateProgress } from "../../core/storage";
import { track } from "../../analytics";
import { SUPPORT_PAGE_PATH } from "../../config";
import { h } from "../../core/ui/dom";
import { showModal, type Modal, type ModalButton } from "../../core/ui/modal";
import { localizePath } from "../../i18n/locales";
import { getActiveLocale, getStrings } from "../../i18n/strings";
import { GOOD_LOOK, type GoodId } from "./goods";
import { createWarehouseHud } from "./hud";
import {
  boxPixelSize,
  ensureSolvable,
  generateOrder,
  isOrderComplete,
  ordersForLevel,
  sizesFor,
  tryLoad,
  warehouseDifficulty,
  type BoxState,
  type WarehouseDifficulty,
  type WarehouseOrder,
} from "./orders";

const GAME_ID = "warehouse-math";
const WAREHOUSE_DIFFICULTIES: readonly WarehouseDifficulty[] = ["easy", "normal", "hard"];
const DRAG_THRESHOLD = 8;
const LOAD_MS = 280;
const THANKS_MS = 1400;
const ARRIVE_MS = 700;
const LEAVE_MS = 700;

type State = "intro" | "arriving" | "playing" | "paused" | "loading" | "thanks" | "leaving";

function feedbackButton(): ModalButton {
  const locale = getActiveLocale();
  return {
    label: getStrings(locale).shareFeedback,
    href: `${import.meta.env.BASE_URL}${localizePath("feedback/", locale)}`,
    external: false,
  };
}

function supportButton(): ModalButton {
  const locale = getActiveLocale();
  return {
    label: getStrings(locale).support,
    href: `${import.meta.env.BASE_URL}${localizePath(SUPPORT_PAGE_PATH, locale)}`,
    external: false,
  };
}

function start(ctx: GameContext, options: StartOptions): GameInstance {
  const strings = getStrings();
  const t = strings.warehouseMath;
  const rng = createRng();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  ctx.root.classList.add("warehouse-math");

  const warehouseFloor = h("div", { class: "wm-box-grid" });
  const warehouse = h("div", { class: "wm-warehouse", role: "group", "aria-label": t.warehouseLabel }, warehouseFloor);
  const warehousePanel = h(
    "section",
    { class: "wm-warehouse-panel" },
    h("h2", { class: "wm-warehouse-title" }, t.warehouseTitle),
    warehouse,
  );
  const cargo = h("div", { class: "wm-cargo", "aria-hidden": "true" });
  const truckBody = h("div", { class: "wm-bed" }, cargo);
  const needs = h("div", { class: "wm-needs", role: "status", "aria-live": "polite" });
  const thanks = h("div", { class: "wm-thanks", role: "status" });
  const bubble = h(
    "div",
    { class: "wm-bubble", "aria-hidden": "true" },
    h("p", { class: "wm-load-hint" }, t.loadHint),
    needs,
    thanks,
  );
  const truck = h(
    "div",
    { class: "wm-truck", "data-drop": "truck" },
    bubble,
    h(
      "div",
      { class: "wm-rig", "aria-hidden": "true" },
      truckBody,
      h(
        "div",
        { class: "wm-cab" },
        h("div", { class: "wm-window" }),
        h("div", { class: "wm-hood" }),
        h("div", { class: "wm-lamp" }),
      ),
      h("div", { class: "wm-chassis" }),
      h("div", { class: "wm-wheels" }, h("span"), h("span")),
    ),
  );
  const dock = h("div", { class: "wm-dock" }, truck);
  const stage = h("div", { class: "stage wm-stage" }, dock, warehousePanel);
  ctx.root.append(stage);

  const hud = createWarehouseHud(() => togglePause());
  stage.append(hud.el);
  const hint = h("p", { class: "wm-hint", role: "status" });
  stage.append(hint);

  let state: State = "intro";
  let modal: Modal | null = null;
  const saved = loadProgress(GAME_ID);
  let difficulty: WarehouseDifficulty = warehouseDifficulty(saved.difficulty);
  let level = options.level ?? saved.levels[difficulty] ?? 1;
  let orderIndex = 1;
  let order: WarehouseOrder = generateOrder(level, difficulty, rng);
  let previousGoods: GoodId[] = [];
  let loadLock = false;
  let animTimer = 0;
  let nextTimer = 0;
  let arriveTimer = 0;
  let hintTimer = 0;

  const ghost = h("div", { class: "wm-box wm-ghost", hidden: "true" });
  document.body.append(ghost);

  function goodLabel(good: GoodId): string {
    return t.goods[good];
  }

  function openModal(options: Parameters<typeof showModal>[1]): void {
    modal?.close();
    modal = showModal(ctx.root, options);
  }

  function closeModal(): void {
    modal?.close();
    modal = null;
  }

  function showHint(text: string): void {
    hint.textContent = text;
    hint.classList.add("visible");
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => hint.classList.remove("visible"), 1600);
  }

  function maxAmount(): number {
    return order.boxes.reduce((m, b) => Math.max(m, b.amount), 1);
  }

  function boxFace(icon: string, amount: number): HTMLElement[] {
    return [
      h("span", { class: "wm-box-flap", "aria-hidden": "true" }),
      h("span", { class: "wm-box-tape", "aria-hidden": "true" }),
      h(
        "span",
        { class: "wm-box-label" },
        h("span", { class: "wm-box-icon", "aria-hidden": "true" }, icon),
        h("span", { class: "wm-box-num" }, String(amount)),
      ),
    ];
  }

  function boxButton(box: BoxState): HTMLButtonElement {
    const look = GOOD_LOOK[box.good];
    const size = boxPixelSize(box.amount, Math.max(maxAmount(), box.amount));
    return h(
      "button",
      {
        class: "wm-box",
        type: "button",
        "data-box": box.id,
        style: `--box: ${look.color}; width: ${size}px; height: ${size}px`,
        "aria-label": t.boxLabel(goodLabel(box.good), box.amount),
      },
      ...boxFace(look.icon, box.amount),
    );
  }

  function renderWarehouse(): void {
    warehouseFloor.replaceChildren(...order.boxes.map((box) => boxButton(box)));
  }

  function renderCargo(): void {
    const chips: HTMLElement[] = [];
    for (const line of order.lines) {
      if (line.loaded <= 0) continue;
      const look = GOOD_LOOK[line.good];
      const fill = Math.min(1, line.loaded / line.need);
      const chip = h(
        "div",
        { class: "wm-cargo-stack", style: `--good: ${look.color}; --fill: ${String(fill)}` },
        h("span", { "aria-hidden": "true" }, look.icon),
        h("span", {}, String(line.loaded)),
      );
      chips.push(chip);
    }
    cargo.replaceChildren(...chips);
    cargo.classList.toggle("is-empty", chips.length === 0);
    const used = order.lines.reduce((s, l) => s + l.loaded, 0);
    const need = order.lines.reduce((s, l) => s + l.need, 0);
    truck.style.setProperty("--load", need === 0 ? "0" : String(Math.min(1, used / need)));
  }

  function syncHud(): void {
    hud.setProgress(
      strings.level(level),
      t.orderOf(orderIndex, ordersForLevel(level)),
      strings.difficultyLine(strings.difficulty[difficulty]),
    );
    needs.replaceChildren(
      ...order.lines.map((line) => {
        const look = GOOD_LOOK[line.good];
        return h(
          "div",
          { class: "wm-need", style: `--good: ${look.color}` },
          h("span", { class: "wm-need-icon", "aria-hidden": "true" }, look.icon),
          h("span", { class: "wm-need-text" }, t.loadedOf(goodLabel(line.good), line.loaded, line.need)),
        );
      }),
    );
  }

  function persistLevel(nextLevel: number): void {
    updateProgress(GAME_ID, (p) => {
      p.difficulty = difficulty as Difficulty;
      p.levels[difficulty] = Math.max(p.levels[difficulty], nextLevel);
    });
  }

  function setupOrder(mode: "intro" | "arrive" | "hold" = "arrive"): void {
    window.clearTimeout(animTimer);
    window.clearTimeout(nextTimer);
    window.clearTimeout(arriveTimer);
    loadLock = false;
    previousGoods = order.lines.map((l) => l.good);
    order = generateOrder(level, difficulty, rng, previousGoods);
    truck.classList.remove("is-thanks", "is-parked");
    bubble.classList.remove("is-thanks");
    bubble.setAttribute("aria-hidden", "true");
    thanks.textContent = "";
    thanks.classList.remove("visible");
    persistLevel(level);
    renderWarehouse();
    renderCargo();
    syncHud();
    if (mode === "intro") {
      holdTruckOffscreen();
      state = "intro";
      showIntro();
    } else if (mode === "hold") {
      holdTruckOffscreen();
      state = "paused";
    } else {
      arriveTruck();
    }
  }

  function holdTruckOffscreen(): void {
    truck.classList.remove("is-leaving", "is-parked");
    if (reducedMotion) truck.classList.remove("is-arriving");
    else truck.classList.add("is-arriving");
  }

  function parkTruck(): void {
    truck.classList.remove("is-arriving");
    truck.classList.add("is-parked");
    bubble.removeAttribute("aria-hidden");
    if (state === "arriving") state = "playing";
  }

  function arriveTruck(): void {
    window.clearTimeout(arriveTimer);
    truck.classList.remove("is-leaving", "is-parked");
    bubble.setAttribute("aria-hidden", "true");
    if (state !== "paused") state = "arriving";
    if (reducedMotion) {
      parkTruck();
      return;
    }
    truck.classList.add("is-arriving");
    void truck.getBoundingClientRect();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => truck.classList.remove("is-arriving"));
    });
    arriveTimer = window.setTimeout(parkTruck, ARRIVE_MS);
  }

  function showIntro(): void {
    const lines = [strings.difficultyLine(strings.difficulty[difficulty]), t.introGoal];
    if (level === 1 || !sessionStorage.getItem("wm-controls-seen")) lines.push(t.controls);
    sessionStorage.setItem("wm-controls-seen", "1");
    openModal({
      title: strings.level(level),
      lines,
      buttons: [
        { label: strings.start, primary: true, onClick: play },
        { label: strings.selectDifficulty, onClick: showDifficultyPicker },
        { label: strings.backToGames, onClick: ctx.exit },
      ],
    });
  }

  function showDifficultyPicker(): void {
    openModal({
      title: strings.selectDifficulty,
      choices: WAREHOUSE_DIFFICULTIES.map((d) => ({
        label: strings.difficulty[d],
        hint: t.difficultyHints[d],
        selected: d === difficulty,
        onClick: () => chooseDifficulty(d),
      })),
      buttons: [{ label: strings.back, primary: true, onClick: showIntro }],
    });
  }

  function chooseDifficulty(next: WarehouseDifficulty): void {
    if (next === difficulty) {
      showIntro();
      return;
    }
    difficulty = next;
    level = updateProgress(GAME_ID, (p) => {
      p.difficulty = next;
    }).levels[next];
    orderIndex = 1;
    setupOrder("intro");
  }

  function play(): void {
    const starting = state === "intro";
    closeModal();
    if (starting) track("game_start", { game_id: GAME_ID, level, difficulty });
    if (starting || !truck.classList.contains("is-parked")) {
      state = "arriving";
      arriveTruck();
      return;
    }
    state = "playing";
  }

  function togglePause(): void {
    if (state === "playing" || state === "arriving") {
      state = "paused";
      openModal({
        title: strings.menu,
        lines: [strings.paused, strings.level(level), t.orderOf(orderIndex, ordersForLevel(level))],
        buttons: [
          { label: strings.resume, primary: true, onClick: play },
          {
            label: strings.restartLevel,
            onClick: () => {
              orderIndex = 1;
              setupOrder("intro");
            },
          },
          feedbackButton(),
          { label: strings.backToGames, onClick: ctx.exit },
        ],
      });
    } else if (state === "paused") {
      play();
    }
  }

  function pickThanks(): string {
    return rng.pick(t.thanks);
  }

  function finishOrder(): void {
    state = "thanks";
    thanks.textContent = pickThanks();
    thanks.classList.add("visible");
    bubble.classList.add("is-thanks");
    truck.classList.add("is-thanks");
    const wait = reducedMotion ? 200 : THANKS_MS;
    animTimer = window.setTimeout(() => {
      state = "leaving";
      truck.classList.remove("is-parked");
      bubble.setAttribute("aria-hidden", "true");
      truck.classList.add("is-leaving");
      const leave = reducedMotion ? 80 : LEAVE_MS;
      nextTimer = window.setTimeout(() => {
        if (orderIndex < ordersForLevel(level)) {
          orderIndex += 1;
          setupOrder("arrive");
          return;
        }
        track("level_complete", { game_id: GAME_ID, level, difficulty });
        persistLevel(level + 1);
        const buttons: ModalButton[] = [];
        if (level === 3 || level === 7 || (level >= 10 && level % 3 === 0)) buttons.push(supportButton());
        const finished = level;
        level += 1;
        orderIndex = 1;
        setupOrder("hold");
        openModal({
          title: t.levelComplete(finished),
          lines: [t.nextTruck],
          buttons: [
            {
              label: strings.nextLevel,
              primary: true,
              onClick: () => {
                closeModal();
                state = "arriving";
                arriveTruck();
              },
            },
            ...buttons,
            { label: strings.backToGames, onClick: ctx.exit },
          ],
        });
      }, leave);
    }, wait);
  }

  function flyBox(from: HTMLElement, done: () => void): void {
    if (reducedMotion) {
      done();
      return;
    }
    const startRect = from.getBoundingClientRect();
    const endRect = cargo.getBoundingClientRect();
    const flyer = from.cloneNode(true) as HTMLElement;
    flyer.classList.add("wm-flyer");
    flyer.style.left = `${startRect.left}px`;
    flyer.style.top = `${startRect.top}px`;
    flyer.style.width = `${startRect.width}px`;
    flyer.style.height = `${startRect.height}px`;
    document.body.append(flyer);
    from.classList.add("is-gone");
    requestAnimationFrame(() => {
      flyer.style.left = `${endRect.left + endRect.width / 2 - startRect.width / 2}px`;
      flyer.style.top = `${endRect.top + endRect.height / 2 - startRect.height / 2}px`;
      flyer.style.transform = "scale(0.55)";
    });
    window.setTimeout(() => {
      flyer.remove();
      done();
    }, LOAD_MS);
  }

  function loadBox(boxId: string, source?: HTMLElement): void {
    if (state !== "playing" || loadLock) return;
    const result = tryLoad(order, boxId);
    if (!result.ok) {
      if (result.reason === "wrong") showHint(t.wrongGood);
      else if (result.reason === "over") showHint(t.tooMuch);
      const el = warehouse.querySelector(`[data-box="${boxId}"]`);
      el?.classList.add("is-shake");
      window.setTimeout(() => el?.classList.remove("is-shake"), 360);
      return;
    }
    loadLock = true;
    state = "loading";
    const src = source ?? warehouse.querySelector<HTMLElement>(`[data-box="${boxId}"]`);
    const apply = () => {
      order = result.order;
      order = ensureSolvable(order, rng, sizesFor(difficulty, level));
      renderWarehouse();
      renderCargo();
      syncHud();
      loadLock = false;
      if (isOrderComplete(order)) finishOrder();
      else state = "playing";
    };
    if (src) flyBox(src, apply);
    else apply();
  }

  let suppressClick = false;
  let drag: {
    id: string;
    pointer: number;
    x: number;
    y: number;
    moved: boolean;
    source: HTMLElement;
  } | null = null;

  function overTruck(x: number, y: number): boolean {
    const r = truck.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function onPointerDown(e: PointerEvent): void {
    if (state !== "playing") return;
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-box]");
    if (!target || !warehouse.contains(target)) return;
    const id = target.dataset.box;
    if (!id) return;
    drag = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false, source: target };
    target.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointer) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    drag.moved = true;
    const look = order.boxes.find((b) => b.id === drag!.id);
    if (look) {
      const vis = GOOD_LOOK[look.good];
      ghost.hidden = false;
      ghost.style.setProperty("--box", vis.color);
      ghost.replaceChildren(...boxFace(vis.icon, look.amount));
      ghost.style.width = drag.source.style.width;
      ghost.style.height = drag.source.style.height;
    }
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    truck.classList.toggle("is-drop", overTruck(e.clientX, e.clientY));
  }

  function onPointerUp(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointer) return;
    const current = drag;
    drag = null;
    ghost.hidden = true;
    truck.classList.remove("is-drop");
    try {
      current.source.releasePointerCapture(e.pointerId);
    } catch {
      // Capture may already be released.
    }
    if (current.moved) {
      suppressClick = true;
      if (overTruck(e.clientX, e.clientY)) loadBox(current.id, current.source);
    }
  }

  function onBoxClick(e: MouseEvent): void {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-box]");
    if (!target || !warehouse.contains(target)) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const id = target.dataset.box;
    if (id) loadBox(id, target);
  }

  warehouse.addEventListener("click", onBoxClick);
  warehouse.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  const keyboard = createKeyboard((e: InputEvent) => {
    if (e.type === "pause") togglePause();
    if (e.type === "confirm" && state !== "playing" && state !== "loading" && state !== "arriving") modal?.confirm();
  });

  setupOrder("intro");

  const onVisibility = () => {
    if (document.hidden && (state === "playing" || state === "arriving")) togglePause();
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    dispose() {
      window.clearTimeout(animTimer);
      window.clearTimeout(nextTimer);
      window.clearTimeout(arriveTimer);
      window.clearTimeout(hintTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      warehouse.removeEventListener("click", onBoxClick);
      warehouse.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      keyboard.dispose();
      ghost.remove();
      ctx.root.classList.remove("warehouse-math");
      ctx.root.replaceChildren();
    },
  };
}

export const runtime: GameRuntime = { start };
