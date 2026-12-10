# ActionCard

The core unit of Actionbox: one action item, rendered as an interface you can finish. OpenUI generates its contents from the Actionbox component library, and this is the visual shell.

Anatomy, top to bottom:
1. **Meta**: source chip, priority pill, due time (mono).
2. **Title** (`title` style) and **why**, one muted line saying why it needs you.
3. **Context well** (`surface-sunk`): thread preview, PR summary, or timeline.
4. **Interaction**: draft editor and tone chips, review box, slot picker.
5. **Action bar**: the primary action, secondaries, then Snooze, Dismiss and Open-in-app after a spacer.

The open card wears `shadow-violet` (the cube side), and only one card per view does. Collapsed, a card becomes a FeedRow (`ab-feedrow`).
