import { error } from "@sveltejs/kit";
import { islands } from "../../lib/world/world";
import type { EntryGenerator, PageLoad } from "./$types";

// D1: island routes come from World_Data, so a new content island needs no route file (Req 1.5, 14.1).
const routed = islands.filter((i) => "route" in i);

export const entries: EntryGenerator = () => routed.map((i) => ({ island: i.route.slice(1) }));

export const load: PageLoad = ({ params }) => {
  const island = routed.find((i) => i.route === `/${params.island}`);
  if (!island) error(404, "Not found");
  return { island: island.id };
};
