import { createLibrary } from "@openuidev/react-lang";
import { components } from "./components";
import { actions } from "./actions";
import { componentGroups } from "./groups";

/** Action cards: root Card. */
export const library = createLibrary({ root: "Card", components, actions, componentGroups });

/** Ask answers: root AnswerScreen, same vocabulary. */
export const askLibrary = createLibrary({ root: "AnswerScreen", components, actions, componentGroups });
