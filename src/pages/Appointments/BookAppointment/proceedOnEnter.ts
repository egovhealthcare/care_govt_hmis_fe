import type { KeyboardEvent } from "react";

import { shortcutActionHandler } from "@/Utils/keyboardShortcutUtils";

/** `data-shortcut-id` of the booking page's Proceed buttons. */
const PROCEED_SHORTCUT_ID = "enter-action";

/**
 * The selected slot or day, or the checked radio. Enter on one of these can
 * only mean "go on". Enter on an unselected slot or day still selects it.
 */
const CURRENT_SELECTION =
  "[aria-pressed='true'], [role='radio'][aria-checked='true']";

/**
 * `onKeyDownCapture` handler that makes Enter on the current selection press
 * Proceed, as the Proceed button's ENTER badge says.
 *
 * The host's global `enter-action` shortcut leaves Enter to the focused
 * button. After a click on a slot (or a day), focus stays on it, so Enter
 * clicked it again, which unselected the slot. Base UI radios swallow Enter.
 *
 * Only elements in the DOM subtree of the element with this handler count, not
 * popups that it opens in portals. Toolbar toggles (rich text formatting) keep
 * Enter. While Proceed is disabled, Enter does nothing.
 */
export function proceedOnEnter(event: KeyboardEvent<HTMLElement>) {
  if (
    event.key !== "Enter" ||
    event.shiftKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.nativeEvent.isComposing
  ) {
    return;
  }

  const target = event.target;
  if (
    !(target instanceof Element) ||
    !event.currentTarget.contains(target) ||
    !target.matches(CURRENT_SELECTION) ||
    target.closest("[role='toolbar']")
  ) {
    return;
  }

  // Proceed is only on screen while a slot is selected in this layout.
  const proceedOnScreen = [
    ...document.querySelectorAll(`[data-shortcut-id='${PROCEED_SHORTCUT_ID}']`),
  ].some((el) => el.getClientRects().length > 0);
  if (!proceedOnScreen) return;

  // Keep the focused slot from handling Enter (that unselects it), and the
  // host's shortcut from pressing Proceed a second time.
  event.preventDefault();
  event.stopPropagation();

  // A held key repeats. The handler skips a disabled Proceed and debounces.
  if (!event.repeat) shortcutActionHandler(PROCEED_SHORTCUT_ID)();
}
