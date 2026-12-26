/** Goods a truck can ask for. Icons sit on the colored boxes. */
export const GOODS = ["milk", "apples", "bread", "eggs", "cheese", "juice"] as const;

export type GoodId = (typeof GOODS)[number];

export const GOOD_LOOK: Record<GoodId, { icon: string; color: string }> = {
  milk: { icon: "\u{1F95B}", color: "#3d8fd4" },
  apples: { icon: "\u{1F34E}", color: "#d64545" },
  bread: { icon: "\u{1F35E}", color: "#c4843a" },
  eggs: { icon: "\u{1F95A}", color: "#d4b44a" },
  cheese: { icon: "\u{1F9C0}", color: "#e0a020" },
  juice: { icon: "\u{1F9C3}", color: "#5aa33a" },
};
