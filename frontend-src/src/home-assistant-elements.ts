/**
 * The elements of Home Assistant the panel uses, such as `ha-form`.
 *
 * Home Assistant loads each with the first page that needs it, and a panel like this one is
 * no such page. Someone who opens Studio first, by its address or a bookmark, would see
 * dialogs without their fields. A page with dashboards needs all of them, so its code is
 * loaded, but no page is shown. Elements that are on screen already start to work then.
 */

/** The element that shows the pages; it has a private list of how each is loaded. */
interface PanelResolver extends HTMLElement {
  _getRoutes?: (
    panels: Record<string, { component_name: string; url_path: string }>
  ) => { routes: Record<string, { load?: () => Promise<unknown> }> };
}

const RESOLVER = "partial-panel-resolver";
const PAGE = "lovelace";
/** The last one opens the sidebar, and it is on every page while that is hidden. */
const NEEDED = ["ha-form", "ha-menu-button"];

/** Loads what is missing. It never fails: without it the panel is as Home Assistant left it. */
export const loadHomeAssistantElements = async (
  elements: Pick<CustomElementRegistry, "get" | "whenDefined">,
  create: (name: string) => HTMLElement
): Promise<void> => {
  if (NEEDED.every((name) => elements.get(name))) return;
  await elements.whenDefined(RESOLVER);
  try {
    const resolver: PanelResolver = create(RESOLVER);
    const page = { component_name: PAGE, url_path: PAGE };
    await resolver._getRoutes?.({ [PAGE]: page }).routes[PAGE].load?.();
  } catch {
    // The panel still works, and the fields come once any other page has loaded them.
  }
};
