import type { Difficulty } from "../../core/difficulty";

export interface Strings {
  siteName: string;
  play: string;
  continue: string;
  levelWithDifficulty: (n: number, difficulty: string) => string;
  startOver: string;
  comingSoon: string;
  support: string;
  supportShort: string;
  shareFeedback: string;

  hubHeadline: string;
  hubIntro: string;
  hubNote: string;
  playGame: (title: string) => string;
  homeTitle: string;
  homeDescription: string;

  menu: string;
  paused: string;
  resume: string;
  restartLevel: string;
  backToGames: string;

  level: (n: number) => string;
  start: string;
  nextLevel: string;
  tryAgain: string;
  ok: string;
  pressEnter: string;
  solved: (ok: number, total: number) => string;

  difficulty: Record<Difficulty, string>;
  difficultyLine: (name: string) => string;
  selectDifficulty: string;
  back: string;
  customSetupTitle: string;
  customOperations: string;
  customMultiplication: string;
  customDivision: string;
  customTables: string;
  customNeedSelection: string;
  customLoadMore: string;

  chrome: {
    about: string;
    feedback: string;
    language: string;
    termsPrivacy: string;
    menuAria: string;
    notFoundTitle: string;
    notFoundHeading: string;
    notFoundBody: string;
    notFoundCta: string;
    walletCopied: string;
    walletFailed: string;
  };

  stl: {
    title: string;
    /** Browser / Open Graph title for the game page. */
    pageTitle: string;
    description: string;
    introGoal: string;
    controls: string;
    levelComplete: string;
    candleOut: string;
    candleOutHint: string;
    exitHint: string;
    exitLocked: string;
    exitLockedHint: string;
    mapFound: string;
    mapFoundHint: string;
    mapDecryptedArrow: string;
    mapDecryptedReveal: string;
    mapDecryptedToast: string;
    coachSolveHint: string;
    coachSolveButton: string;
    coachMeterHint: string;
    difficultyHints: Record<Difficulty, string>;
  };

  lookUp: {
    title: string;
    pageTitle: string;
    description: string;
    introGoal: string;
    /** Short intro lines shown on the wave card. */
    introRules: string[];
    fire: string;
    divisorLabel: string;
    wave: (n: number) => string;
    score: (n: number) => string;
    /** Station health, 0–100. */
    health: (n: number) => string;
    healthLabel: string;
    shields: (n: number) => string;
    shieldLabel: string;
    taskPrompt: (n: number) => string;
    /** Off-screen asteroid: shown with the red arrow, not yet targetable. */
    targetIncoming: string;
    /** Numbered repair: a proper divisor collects it. */
    lifePrompt: (n: number) => string;
    /** Numbered shield: a proper divisor collects it. */
    shieldPrompt: (n: number) => string;
    pickTarget: string;
    waveClear: string;
    waveClearHint: string;
    nextWave: string;
    stationHit: string;
    stationHitHint: string;
    difficultyHints: Record<Exclude<Difficulty, "custom">, string>;
  };

  warehouseMath: {
    title: string;
    pageTitle: string;
    description: string;
    introGoal: string;
    controls: string;
    order: (n: number) => string;
    orderOf: (n: number, total: number) => string;
    levelComplete: (n: number) => string;
    loadedOf: (good: string, loaded: number, need: number) => string;
    boxLabel: (good: string, amount: number) => string;
    warehouseLabel: string;
    warehouseTitle: string;
    loadHint: string;
    wrongGood: string;
    tooMuch: string;
    nextTruck: string;
    thanks: readonly [string, string, string];
    goods: {
      milk: string;
      apples: string;
      bread: string;
      eggs: string;
      cheese: string;
      juice: string;
    };
    difficultyHints: Record<"easy" | "normal" | "hard", string>;
  };
}
