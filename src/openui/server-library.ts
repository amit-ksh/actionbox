// The same vocabulary as library.tsx, without React: used by server routes to build system prompts.
import { createLibrary, defineComponent } from "@openuidev/lang-core";
import * as D from "./defs";
import { actions } from "./actions";
import { componentGroups } from "./groups";

const components = Object.values(D)
  .filter((d): d is (typeof D)["Card"] => typeof d === "object" && d !== null && "props" in d)
  .map((d) => defineComponent({ ...d, component: null }));

export const serverLibrary = createLibrary({ root: "Card", components, actions, componentGroups });
export const serverAskLibrary = createLibrary({ root: "AnswerScreen", components, actions, componentGroups });
