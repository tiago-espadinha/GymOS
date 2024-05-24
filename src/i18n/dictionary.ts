/** A word that changes with the count. */
export interface PluralForms {
  one: string;
  other: string;
}

/**
 * The English dictionary. Its shape is the contract: every other language is typed `Dictionary`,
 * so a key missing from it fails `npx tsc -b`.
 */
export const en = {
  count: {
    set: { one: "set", other: "sets" },
  },
} satisfies { [group: string]: { [key: string]: PluralForms | string } };

export type Dictionary = typeof en;
