// What live.mjs looks for in each sample: the texts it picks, and what each copy must say.
// `at` is a part of the line that must be named, for a text that the source doesn't have as such.
const COMMON = {
  count: /^\d+ clicks$/,
  button: "Default", second: "Secondary", disabled: "Disabled", checked: "Accept terms", tab: "Account",
  field: "Email",
  inComponent: "Venous Return", innermost: "The innermost text",
  cell: "Monsters Inc", number: "$864.00", cellAt: 'v.text_box("customer"', numberAt: 'v.text_box("amount"', cellRow: /row 2|INV-0043/,
  item: "Label the tube", listTitle: "List", itemAt: 'v.text_box("name"', itemRow: /(row|item) 2|task2/,
  dialog: "Open dialog", answer: "Keep it", menu: "Open menu", menuRow: "Archive",
};
const PEOPLE = {
  ...COMMON, count: /^Pressed \d+ times$/, checked: "I agree to the terms", tab: "Overview", field: "Name", inComponent: "Night Drive", innermost: "Text in the innermost card",
  cell: "INV-002", number: "$150.00", cellRow: /row 2|INV-002" *in|key="INV-002"/, item: "Mary Seacole", itemRow: /(row|item) 3|person 3|key="3"/, answer: "Cancel", menu: "Actions",
};
export const CHECKS = {
  ui_kit: COMMON,
  serum: { ...COMMON, cellAt: "serumui.components.data_table(", numberAt: "serumui.components.data_table(" },
  // Its table counts the row of titles. The label of an empty field is painted with no colour.
  bloodline: { ...COMMON, field: "", cellAt: "bloodlineui.records(", numberAt: "bloodlineui.records(", cellRow: /row [23]/, itemAt: 'bloodlineui.text(mut v, "name"' },
  // It has no tabs and no card: its choices are plain buttons, so there's no selected state to give.
  bloodmagic: { ...COMMON, tab: "", inComponent: "Live" },
  hemocharts: COMMON,
  hero: { ...PEOPLE, cellAt: "poraui.table(", numberAt: "poraui.table(", itemAt: 'poraui.text(mut v, "name"' },
  // What a library doesn't tell a screen reader, Veintap can't know either.
  bloodcn: { ...PEOPLE, limits: { "a checkbox says whether it's checked": "shadcn.checkbox gives its state to a row, and ui takes it from a button only" }, cellAt: 'shadcn.table_text(mut v, "number"', numberAt: 'shadcn.table_text(mut v, "amount"', itemAt: 'shadcn.item_content(mut v, "name"' },
  totem: { ...COMMON, count: /^\d+ CLICKS$/, button: "DEFAULT", second: "Secondary", disabled: "DISABLED", checked: "ACCEPT TERMS", tab: "ACCOUNT", field: "EMAIL", inComponent: "VENOUS RETURN", dialog: "DIALOG", answer: "KEEP", menu: "MENU", cellAt: 'cell("customer"', numberAt: 'cell("amount"', itemAt: 'cell("name"' },
  harmo: { ...COMMON, inComponent: "No donors today", cellAt: 'harmo.table_cell(mut v, "customer"', numberAt: 'harmo.table_cell(mut v, "amount"' },
  // Its buttons take touches on 48 px and paint 40.
  material: { ...COMMON, isTouchTaller: true, inComponent: "O negative, gave in May" },
  dracula: { ...COMMON, inComponent: "No donors today", cellAt: "dracula.table(", numberAt: "dracula.table(" },
  // The app draws each cell, in the row and the column that the table counts.
  bloody: { ...COMMON, inComponent: "Two units are left.", cellRow: /in item 2, item 2 in/, cellAt: 'v.text("cell"', numberAt: 'v.text("cell"' },
  cosmospan: { ...COMMON, inComponent: "Two units are left.", cellRow: /in item 2, item 2 in/, cellAt: 'v.text("cell"', numberAt: 'v.text("cell"' },
  // The app's own helpers give its texts.
  // Vein UI has nodes, not components.
  vein_ui: { ...COMMON, inComponent: "", cellAt: 'words("customer"', numberAt: 'words("amount"', itemAt: 'words("name"' },
  nako: { ...COMMON, inComponent: "Notifications", limits: { "a checkbox says whether it's checked": "nako.ui.tick_box gives its button the state selected, so a copy says that" } },
};
