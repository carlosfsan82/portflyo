// Dev-only Tuning_Panel (Req 19.1–19.4). scene.ts imports this only under import.meta.env.DEV,
// so production chunks contain no Tweakpane. Edits mutate T in place; nothing is persisted.

import { Pane, type FolderApi } from "tweakpane";
import { T } from "../world/constants";
import { HOUR_MAX, timeLabel } from "../world/sky";

type Node = Record<string | number, unknown>;

// Numbers become controls; tuples and objects become folders with one control per element.
function bind(parent: Pane | FolderApi, obj: Node, keys = Object.keys(obj)): void {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === "object" && value !== null) {
      bind(parent.addFolder({ title: key, expanded: false }), value as Node);
    } else {
      parent.addBinding(obj, key);
    }
  }
}

/** Builds the panel over `T` and the sky clock over `hour`. Call `dispose()` on teardown. */
export function tune(hour: { fixed: number | null }, hourNow: () => number): Pane {
  const pane = new Pane({ title: "Tuning", expanded: false });
  const keys = Object.keys(T);
  const panel = keys.filter((k) => k.startsWith("PANEL_"));
  bind(
    pane,
    T,
    keys.filter((k) => !panel.includes(k)),
  );
  bind(pane.addFolder({ title: "Panel", expanded: false }), T, panel);
  // D23, Req 19.10: Panel.svelte reads unitless `--PANEL_*` inline properties, and inline
  // values beat inherited ones, so write onto the dialog itself (the only `dialog`).
  pane.on("change", () => {
    const style = document.querySelector("dialog")?.style;
    for (const k of panel) style?.setProperty(`--${k}`, String((T as Node)[k]));
  });
  // Req 19.7: moving the slider pins the hour scene.ts lights by. The max is 23:59 so the
  // slider stays inside [0, HOUR_MAX). The label polls, so it follows the live clock too.
  const sky = pane.addFolder({ title: "Sky clock", expanded: false });
  const clock = {
    hour: hourNow(),
    get time() {
      return timeLabel(hourNow());
    },
  };
  sky
    .addBinding(clock, "hour", { min: 0, max: HOUR_MAX - 1 / 60 })
    .on("change", (e) => (hour.fixed = e.value));
  sky.addBinding(clock, "time", { readonly: true });
  return pane;
}
