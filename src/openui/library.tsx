import { createLibrary } from "@openuidev/react-lang";
import { components, Card, CardHeader, Section, Row, Callout, ActionButton } from "./components";
import { composeComponents } from "./compose-components";
import { actions, composeActions } from "./actions";
import { componentGroups } from "./groups";

/** Action cards: root Card. */
export const library = createLibrary({ root: "Card", components, actions, componentGroups });

/** Ask answers: root AnswerScreen, same vocabulary. */
export const askLibrary = createLibrary({ root: "AnswerScreen", components, actions, componentGroups });

/** Composer proposals: root Card, the layout pieces plus the editable compose previews. Only ConfirmCompose and DiscardCompose. */
export const composeLibrary = createLibrary({
  root: "Card",
  components: [Card, CardHeader, Section, Row, Callout, ActionButton, ...composeComponents],
  actions: composeActions,
  componentGroups: [
    { name: "Layout", components: ["Card", "CardHeader", "Section", "Row", "Callout"] },
    { name: "Compose", components: ["ComposeEmailPreview", "ComposeEventPreview", "ComposeTaskPreview", "ComposeBar", "ActionButton"] },
  ],
});
