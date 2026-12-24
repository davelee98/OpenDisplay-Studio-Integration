import type { HomeAssistant } from "./types";

/**
 * The harness's stand-in for Home Assistant's `ha-entity-picker`. What matters is where its
 * list is: as in the frontends 20260624.3 (2026.7) and 20261125.7 (2026.12), a modal
 * `<dialog>` in the picker's own shadow root. The browser puts it above our dialog. Escape
 * and a click beside it close only the list, and a choice is reported once the list is gone.
 */
class DemoEntityPicker extends HTMLElement {
  private hassValue?: HomeAssistant;
  private current = "";
  private text = "";
  private domains?: string[];
  private included?: string[];
  private excluded: string[] = [];
  private isDisabled = false;
  private readonly root = this.attachShadow({ mode: "open" });

  set hass(value: HomeAssistant | undefined) {
    this.hassValue = value;
  }
  set includeDomains(value: string[] | undefined) {
    this.domains = value;
  }
  set includeEntities(value: string[] | undefined) {
    this.included = value;
  }
  set excludeEntities(value: string[] | undefined) {
    this.excluded = value ?? [];
  }
  set disabled(value: boolean) {
    this.isDisabled = value;
    this.draw();
  }
  set label(value: string) {
    this.text = value;
    this.draw();
  }
  get value(): string {
    return this.current;
  }
  set value(value: string | undefined) {
    this.current = value ?? "";
    this.draw();
  }

  connectedCallback(): void {
    this.draw();
  }

  private draw(): void {
    if (!this.isConnected || this.root.querySelector("dialog")) return;
    const field = document.createElement("button");
    field.type = "button";
    field.style.cssText = "width:100%;height:32px;text-align:start";
    field.setAttribute("aria-label", this.text);
    field.textContent = this.current;
    field.disabled = this.isDisabled;
    field.addEventListener("click", () => this.open());
    this.root.replaceChildren(field);
    if (this.current && !this.isDisabled) {
      const clear = document.createElement("button");
      clear.type = "button";
      clear.textContent = "Clear";
      clear.addEventListener("click", () => this.choose(undefined));
      this.root.append(clear);
    }
  }

  private offered(search: string): string[] {
    return Object.keys(this.hassValue?.states ?? {}).filter(
      (id) =>
        (this.included?.includes(id) ?? true) &&
        !this.excluded.includes(id) &&
        (this.domains?.includes(id.split(".")[0]) ?? true) &&
        id.includes(search)
    );
  }

  private open(): void {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", this.text);
    const search = document.createElement("input");
    search.setAttribute("aria-label", "Search");
    const list = document.createElement("div");
    list.setAttribute("role", "listbox");
    let chosen: string | undefined;
    const showOffered = (): void =>
      list.replaceChildren(
        ...this.offered(search.value).map((id) => {
          const option = document.createElement("div");
          option.setAttribute("role", "option");
          option.textContent = id;
          option.addEventListener("click", () => {
            chosen = id;
            dialog.close();
          });
          return option;
        })
      );
    search.addEventListener("input", showOffered);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      dialog.remove();
      this.draw();
      this.root.querySelector("button")?.focus();
      if (chosen !== undefined) this.choose(chosen);
    });
    showOffered();
    dialog.append(search, list);
    this.root.append(dialog);
    dialog.showModal();
  }

  private choose(value: string | undefined): void {
    this.current = value ?? "";
    this.draw();
    this.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: { value },
        bubbles: true,
        composed: true,
      })
    );
  }
}

if (!customElements.get("ha-entity-picker")) {
  customElements.define("ha-entity-picker", DemoEntityPicker);
}
