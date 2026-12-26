import "./index.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "./ods-app";
import sharedEntities from "../../tests/fixtures/entity_choices.json";
import robotoRegular from "@fontsource/roboto/files/roboto-latin-400-normal.woff2?url";
import robotoBold from "@fontsource/roboto/files/roboto-latin-700-normal.woff2?url";
import robotoItalic from "@fontsource/roboto/files/roboto-latin-400-italic.woff2?url";
import robotoThin from "@fontsource/roboto/files/roboto-latin-100-normal.woff2?url";
import robotoBlack from "@fontsource/roboto/files/roboto-latin-900-normal.woff2?url";
import robotoMonoBold from "@fontsource/roboto-mono/files/roboto-mono-latin-700-normal.woff2?url";
import robotoMono from "@fontsource/roboto-mono/files/roboto-mono-latin-400-normal.woff2?url";
import {
  exportedFile,
  exportedGroup,
  preparedGroup,
  preparedImport,
  readNewDashboard,
  type MockInstallation,
  changedDisplay,
  withFullSides,
} from "./dev-dashboard-file";
import { MockPictures } from "./dev-dashboard-pictures";
import { MockConnection } from "./dev-connection";
import { MockDeliveries } from "./dev-delivery";
import { MockDisplays } from "./dev-displays";
import { framedAnswer, framedPicture } from "./dev-margins";
import { refusal } from "./dev-refusal";
import { MockTemplates } from "./dev-group-templates";
import { MockPackages, type MockPackage } from "./dev-packages";
import type { MockUpload } from "./dev-package-uploads";
import { MockSends } from "./dev-sends";
import "./dev-entity-picker";
import {
  mockAutomaticFrames,
  mockFreedContainer,
} from "./dev-automatic-layout";
import { offeredStarters } from "./dev-starters";
import {
  asAdvanced,
  hasRoomFor,
  layoutFits,
  mockLayoutFrames,
  withRegionFrames,
} from "./dev-layout";
import {
  migratedWidget,
  noticeWidget,
  withInstalledVersions,
} from "./dev-widget-versions";
import { hasSameContent } from "./dashboards";
import { createId } from "./ids";
import { loadPrimitiveDefinitions } from "./primitive-definitions";
import { primitiveBounds } from "./primitive-shape";
import { createPrimitive } from "./primitives";
import { allItems, findItem, isAutomatic, locate } from "./tree";
import { mockConvertedWidget } from "./dev-conversion";
import { optionDefaults, widgetsAwaitingSources } from "./widget-fields";
import { loadWidgetDefinitions } from "./widget-definitions";
import type {
  BrokenDashboard,
  DashboardVersion,
  Delivery,
  WidgetCatalog,
  WidgetDefinition,
  WidgetLoadError,
  HomeAssistant,
  ImportChoices,
  ContainerItem,
  Dashboard,
  Display,
  DisplayDevice,
  OfferedSettings,
  FontInfo,
  LeafItem,
  Primitive,
  PrimitiveItem,
  StudioItem,
  WidgetConfig,
  WidgetItem,
  GridLayout,
  RenderWarning,
  SavedDashboard,
  StarterRequest,
  SentDashboard,
  SentToDisplays,
} from "./types";

const primitiveDefinitions = loadPrimitiveDefinitions();

/** A few of the icons the renderer draws, enough for the icon picker to search. */
const ICON_NAMES = [
  "home",
  "home-outline",
  "home-assistant",
  "thermometer",
  "thermometer-low",
  "water",
  "water-percent",
  "weather-sunny",
  "weather-cloudy",
  "star",
  "star-outline",
  "lightbulb",
  "lightbulb-outline",
  "lock",
  "door",
  "fan",
  "battery",
  "wifi",
];

/** The OpenDisplay devices the harness pretends Home Assistant has set up. */
const allDevices: DisplayDevice[] = [
  {
    id: "hallway",
    name: "Hallway display",
    manufacturer: "Seeed Studio",
    model: '7.5" BWR',
    width: 800,
    height: 480,
    palette: "bwr",
    colors: ["black", "white", "red"],
  },
  {
    id: "kitchen",
    name: "Kitchen e-paper",
    manufacturer: "OpenDisplay",
    model: '2.9" MONO',
    width: 296,
    height: 128,
    palette: "bw",
    colors: ["black", "white"],
  },
];

/** The values that the OpenDisplay integration of Home Assistant itself offers. */
const uploadSettings: OfferedSettings = {
  ditherMode: [
    "none",
    "burkes",
    "ordered",
    "floyd_steinberg",
    "atkinson",
    "stucki",
    "sierra",
    "sierra_lite",
    "jarvis_judice_ninke",
  ],
  refreshMode: ["full", "fast"],
};

/** A primitive as the panel creates it, with the given fields changed. */
const primitiveOf = (
  type: Primitive["type"],
  values: Record<string, unknown>
): Primitive => {
  const primitive = createPrimitive(
    primitiveDefinitions.find((definition) => definition.type === type),
    { x: 0, y: 0, displayWidth: 1280, displayHeight: 800 }
  );
  if (!primitive) throw new Error(`No definition for ${type}`);
  return Object.assign(primitive, values);
};

/** `?icons` draws the real Material Design icons, for the pictures of the README. */
const REAL_ICONS = new URLSearchParams(location.search).has("icons");

/** The SVG path of an icon name such as `mdi:align-left`, from the `@mdi/js` package. */
const materialIconPath = async (name: string): Promise<string | undefined> => {
  const icons: Record<string, unknown> = { ...(await import("@mdi/js")) };
  const exportName = name
    .replace(/^mdi:/, "mdi-")
    .replace(/-(\w)/g, (_match, letter: string) => letter.toUpperCase());
  const path = icons[exportName];
  return typeof path === "string" ? path : undefined;
};

const drawMaterialIcon = async (element: HTMLElement): Promise<void> => {
  const path = await materialIconPath(element.getAttribute("icon") ?? "");
  if (!path) return;
  element.innerHTML = [
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor">',
    `<path d="${path}"></path>`,
    "</svg>",
  ].join("");
};

if (!customElements.get("ha-icon")) {
  customElements.define(
    "ha-icon",
    class extends HTMLElement {
      connectedCallback(): void {
        this.setAttribute("aria-hidden", "true");
        if (REAL_ICONS) {
          void drawMaterialIcon(this);
          return;
        }
        this.textContent =
          (
            {
              "mdi:thermometer": "♨",
              "mdi:format-text": "T",
              "mdi:rectangle-outline": "□",
              "mdi:vector-line": "╱",
              "mdi:circle-outline": "○",
              "mdi:ellipse-outline": "⬭",
              "mdi:star-outline": "☆",
              "mdi:qrcode": "▦",
              "mdi:progress-helper": "◒",
              "mdi:magnify": "⌕",
              "mdi:layers-outline": "≡",
              "mdi:tune": "⚙",
              "mdi:view-dashboard-outline": "▦",
              "mdi:widgets-outline": "❖",
              "mdi:alert-outline": "⚠",
              "mdi:plus": "+",
              "mdi:plus-circle": "⊕",
              "mdi:dots-horizontal": "⋯",
              "mdi:pencil-outline": "✎",
              "mdi:cog-outline": "⚙",
              "mdi:delete-outline": "×",
              "mdi:monitor-edit": "▣",
              "mdi:monitor": "▣",
              "mdi:devices": "▦",
              "mdi:tools": "⚒",
              "mdi:code-tags": "</>",
              "mdi:chevron-left": "‹",
              "mdi:chevron-right": "›",
              "mdi:content-copy": "⧉",
              "mdi:check": "✓",
              "mdi:alert-circle-outline": "!",
              "mdi:restore": "↺",
              "mdi:close": "×",
              "mdi:magnet": "∩",
              "mdi:lock": "●",
              "mdi:lock-open-variant-outline": "○",
              "mdi:eye-outline": "◉",
              "mdi:eye-off-outline": "⊘",
              "mdi:drag-vertical": "⋮",
              "mdi:undo": "↶",
              "mdi:redo": "↷",
            } as Record<string, string>
          )[this.getAttribute("icon") ?? ""] ?? "•";
      }
      set icon(value: string) {
        this.setAttribute("icon", value);
        this.connectedCallback();
      }
    }
  );
}

if (!customElements.get("ha-button")) {
  customElements.define(
    "ha-button",
    class extends HTMLElement {
      private spaceDown?: KeyboardEvent;

      constructor() {
        super();
        // The real one has a button inside, which the browser presses with these keys.
        this.addEventListener("keypress", (event) => {
          if (event.key === "Enter") this.click();
        });
        this.addEventListener("keydown", (event) => {
          if (event.key === " ") this.spaceDown = event;
        });
        this.addEventListener("keyup", (event) => {
          if (event.key !== " ") return;
          const pressed = this.spaceDown && !this.spaceDown.defaultPrevented;
          this.spaceDown = undefined;
          if (pressed) this.click();
        });
      }

      connectedCallback(): void {
        const disabled = this.hasAttribute("disabled");
        this.setAttribute("role", "button");
        if (disabled) this.setAttribute("aria-disabled", "true");
        this.setAttribute("tabindex", disabled ? "-1" : "0");
        this.style.cssText =
          "display:inline-flex;align-items:center;min-height:38px;padding:0 14px;border:1px solid #8a949b;border-radius:20px;background:#fff;cursor:pointer;font:500 14px Roboto,sans-serif";
        this.style.opacity = disabled ? ".5" : "1";
      }
      set disabled(value: boolean) {
        // The button inside the real one loses the focus when it is disabled.
        if (value && this.matches(":focus")) this.blur();
        this.toggleAttribute("disabled", value);
        this.setAttribute("aria-disabled", String(value));
        this.setAttribute("tabindex", value ? "-1" : "0");
        this.style.opacity = value ? ".5" : "1";
      }
    }
  );
}

if (!customElements.get("ha-alert")) {
  customElements.define(
    "ha-alert",
    class extends HTMLElement {
      connectedCallback(): void {
        this.style.cssText =
          "display:block;margin:8px;padding:10px;border-radius:8px;background:#fff3cd;color:#5d4800";
        // The real one has a part inside with this role.
        if (!this.hasAttribute("role")) this.setAttribute("role", "alert");
        if (this.hasAttribute("dismissable")) {
          this.append(this.closeButton());
        }
      }

      private closeButton(): HTMLButtonElement {
        const button = document.createElement("button");
        button.textContent = "×";
        button.setAttribute("aria-label", "Dismiss alert");
        button.addEventListener("click", () =>
          this.dispatchEvent(new CustomEvent("alert-dismissed-clicked"))
        );
        return button;
      }
    }
  );
}

const controlType = (isBoolean: boolean, isNumber: boolean): string => {
  if (isBoolean) {
    return "checkbox";
  }
  return isNumber ? "number" : "text";
};

const controlValue = (input: HTMLInputElement): boolean | number | string => {
  if (input.type === "checkbox") {
    return input.checked;
  }
  if (input.type === "number") {
    return Number(input.value);
  }
  return input.value;
};

interface DemoFormSchema {
  name?: string;
  label?: string;
  type?: string;
  title?: string;
  expanded?: boolean;
  required?: boolean;
  disabled?: boolean;
  selector?: Record<string, unknown>;
  schema?: DemoFormSchema[];
  context?: Record<string, string>;
}

interface DemoEntitySelector {
  multiple?: boolean;
  include_entities?: string[];
  exclude_entities?: string[];
  domain?: string | string[];
  filter?: { domain?: string | string[] };
}

/** Properties an element can have before Home Assistant's code makes it a form. */
const FORM_PROPERTIES = [
  "hass",
  "computeLabel",
  "computeHelper",
  "data",
  "schema",
  "disabled",
];

const isSame = (first: unknown, second: unknown): boolean =>
  JSON.stringify(first) === JSON.stringify(second);

/** Like Home Assistant, the harness has no form until a page that needs one is loaded. */
if (!customElements.get("ha-menu-button")) {
  // As the real one, it is there only while Home Assistant hides its sidebar.
  const sidebarHidden = window.matchMedia("(max-width: 870px)");
  customElements.define(
    "ha-menu-button",
    class extends HTMLElement {
      private readonly show = (): void => {
        const button = document.createElement("button");
        button.setAttribute("aria-label", "Sidebar toggle");
        button.textContent = "☰";
        button.style.cssText =
          "width:48px;height:48px;padding:0;border:0;background:none;color:inherit";
        button.addEventListener("click", () =>
          this.dispatchEvent(
            new CustomEvent("hass-toggle-menu", {
              bubbles: true,
              composed: true,
            })
          )
        );
        this.replaceChildren(...(sidebarHidden.matches ? [button] : []));
      };
      connectedCallback(): void {
        this.show();
        sidebarHidden.addEventListener("change", this.show);
      }
      disconnectedCallback(): void {
        sidebarHidden.removeEventListener("change", this.show);
      }
    }
  );
}

const defineForm = (): void => {
  if (customElements.get("ha-form")) return;
  customElements.define(
    "ha-form",
    class DemoForm extends HTMLElement {
      private formData: Record<string, unknown> = {};
      private formSchema: DemoFormSchema[] = [];
      private labelFor?: (entry: DemoFormSchema) => string;
      private helperFor?: (entry: DemoFormSchema) => string;
      private isDisabled = false;
      private openSections = new Set<string | undefined>();
      private hassValue: unknown;
      constructor() {
        super();
        // As Lit does: what was set before goes through the setters now.
        for (const name of FORM_PROPERTIES) {
          if (!Object.hasOwn(this, name)) continue;
          const value: unknown = Reflect.get(this, name);
          Reflect.deleteProperty(this, name);
          Reflect.set(this, name, value);
        }
      }
      set hass(value: unknown) {
        this.hassValue = value;
      }
      set computeLabel(value: ((entry: DemoFormSchema) => string) | undefined) {
        if (value === this.labelFor) return;
        this.labelFor = value;
        this.draw();
      }
      set computeHelper(
        value: ((entry: DemoFormSchema) => string) | undefined
      ) {
        if (value === this.helperFor) return;
        this.helperFor = value;
        this.draw();
      }
      // As in the real one, a field that is typed in keeps the focus.
      set data(value: Record<string, unknown>) {
        if (isSame(value, this.formData)) return;
        const previous = this.formData;
        this.formData = value;
        this.draw();
        for (const field of this.formSchema) {
          this.dropOtherAttribute(field, previous);
        }
      }
      /** As in the real one, another entity takes a value away that it does not have. */
      private dropOtherAttribute(
        field: DemoFormSchema,
        previous: Record<string, unknown>
      ): void {
        const key = field.context?.filter_entity;
        if (!key || !field.name) return;
        const entityId = String(this.formData[key]);
        const attribute = this.formData[field.name];
        if (!previous[key] || previous[key] === entityId || !attribute) return;
        const states = (this.hassValue as HomeAssistant).states;
        const known = states?.[entityId]?.attributes ?? {};
        if (!(String(attribute) in known)) {
          this.updateValue(field.name, undefined);
        }
      }
      set schema(value: DemoFormSchema[]) {
        if (isSame(value, this.formSchema)) return;
        this.formSchema = value;
        this.draw();
      }
      set disabled(value: boolean) {
        if (value === this.isDisabled) return;
        this.isDisabled = value;
        this.draw();
      }
      connectedCallback(): void {
        this.draw();
      }
      private draw(): void {
        if (!this.isConnected) return;
        // Read here, because the event of a section comes only after the next drawing.
        this.openSections = new Set(
          [...this.querySelectorAll<HTMLElement>("details[open]")].map(
            ({ dataset }) => dataset.section
          )
        );
        const fragment = document.createDocumentFragment();
        this.renderFields(this.formSchema, fragment);
        this.replaceChildren(fragment);
      }
      private renderFields(
        schema: DemoFormSchema[],
        target: DocumentFragment | HTMLElement
      ): void {
        for (const entry of schema) {
          if (entry.type === "grid" && entry.schema) {
            const grid = document.createElement("div");
            grid.style.cssText =
              "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px";
            this.renderFields(entry.schema, grid);
            target.append(grid);
          } else if (entry.type === "expandable" && entry.schema) {
            const details = document.createElement("details");
            const key = entry.name ?? entry.title ?? entry.label ?? "advanced";
            details.dataset.section = key;
            details.open =
              Boolean(entry.expanded) || this.openSections.has(key);
            details.style.cssText =
              "margin:4px 0 10px;border-top:1px solid #d8dde0;padding-top:10px";
            const summary = document.createElement("summary");
            summary.textContent =
              entry.title ??
              entry.label ??
              this.labelFor?.(entry) ??
              entry.name ??
              "Advanced";
            summary.style.cssText =
              "cursor:pointer;font:500 12px Roboto,sans-serif";
            details.append(summary);
            const content = document.createElement("div");
            content.style.cssText = "padding-top:12px";
            const description = this.helperFor?.(entry);
            if (description) content.append(this.renderHelper(description));
            this.renderFields(entry.schema, content);
            details.append(content);
            target.append(details);
          } else if (entry.name && entry.selector) {
            target.append(this.renderField(entry));
            const helper = this.helperFor?.(entry);
            if (helper) target.append(this.renderHelper(helper));
          }
        }
      }
      private renderHelper(text: string): HTMLElement {
        const helper = document.createElement("small");
        helper.className = "form-helper";
        helper.style.cssText =
          "display:block;margin:-6px 0 12px;color:#68727a;font:11px Roboto,sans-serif";
        helper.textContent = text;
        return helper;
      }
      private renderField(field: DemoFormSchema): HTMLLabelElement {
        const name = field.name!;
        const selector = field.selector!;
        const fieldLabel = field.label ?? this.labelFor?.(field) ?? name;
        const label = document.createElement("label");
        label.style.cssText =
          "display:grid;grid-template-columns:minmax(0,1fr);gap:5px;margin:0 0 12px;font:500 12px Roboto,sans-serif";
        label.append(fieldLabel);
        const selectConfig = selector.select as
          | {
              options?: Array<string | { value: string; label?: string }>;
              multiple?: boolean;
            }
          | undefined;
        if (selectConfig) {
          label.append(this.renderSelect(field, selectConfig, fieldLabel));
          return label;
        }
        const textarea = this.renderTextArea(field, selector, fieldLabel);
        if (textarea) {
          label.append(textarea);
          return label;
        }
        const picker = this.renderEntityPicker(field, selector, fieldLabel);
        if (picker) {
          label.append(picker);
          return label;
        }
        const input = document.createElement("input");
        input.style.cssText =
          "height:38px;padding:0 9px;border:1px solid #aab2b8;border-radius:8px";
        input.setAttribute("aria-label", fieldLabel);
        const entityKey = field.context?.filter_entity;
        if (entityKey) input.dataset.entity = String(this.formData[entityKey]);
        const attributeKey = field.context?.filter_attribute;
        if (attributeKey) {
          input.dataset.attribute = String(this.formData[attributeKey]);
        }
        const isBoolean = "boolean" in selector;
        const numberConfig = selector.number as
          { min?: number; max?: number; step?: number } | undefined;
        input.type = controlType(isBoolean, Boolean(numberConfig));
        input.disabled = this.isDisabled || Boolean(field.disabled);
        input.required = Boolean(field.required);
        if (numberConfig) {
          if (numberConfig.min !== undefined) {
            input.min = String(numberConfig.min);
          }
          if (numberConfig.max !== undefined) {
            input.max = String(numberConfig.max);
          }
          if (numberConfig.step !== undefined) {
            input.step = String(numberConfig.step);
          }
        }
        const entityConfig = selector.entity as
          { multiple?: boolean } | undefined;
        const picksSeveral = Boolean(entityConfig?.multiple);
        const current = this.formData[name];
        if (isBoolean) input.checked = Boolean(current);
        else if (Array.isArray(current)) input.value = current.join(", ");
        else input.value = String(current ?? "");
        input.addEventListener(isBoolean ? "change" : "input", () => {
          if ("state" in selector && input.value === "") {
            // As in the real one, an emptied list of states has no value at all.
            this.updateValue(name, undefined);
            return;
          }
          this.updateValue(
            name,
            picksSeveral
              ? input.value
                  .split(",")
                  .map((id) => id.trim())
                  .filter(Boolean)
              : controlValue(input)
          );
        });
        label.append(input);
        return label;
      }
      /** The picker for one entity; several are a text with commas here. */
      private renderEntityPicker(
        field: DemoFormSchema,
        selector: Record<string, unknown>,
        fieldLabel: string
      ): HTMLElement | undefined {
        const config = selector.entity as DemoEntitySelector | undefined;
        if (!config || config.multiple) return undefined;
        const name = field.name!;
        const domains = config.filter?.domain ?? config.domain;
        const picker = document.createElement("ha-entity-picker");
        picker.addEventListener("value-changed", (event) => {
          event.stopPropagation();
          this.updateValue(name, (event as CustomEvent).detail.value);
        });
        return Object.assign(picker, {
          hass: this.hassValue,
          label: fieldLabel,
          value: this.formData[name],
          disabled: this.isDisabled || Boolean(field.disabled),
          includeEntities: config.include_entities,
          excludeEntities: config.exclude_entities,
          includeDomains: domains && [domains].flat(),
        });
      }
      private renderSelect(
        field: DemoFormSchema,
        config: {
          options?: Array<string | { value: string; label?: string }>;
          multiple?: boolean;
        },
        fieldLabel: string
      ): HTMLSelectElement {
        const name = field.name!;
        const select = document.createElement("select");
        select.style.cssText = `${config.multiple ? "" : "height:38px;"}min-width:0;padding:0 9px;border:1px solid #aab2b8;border-radius:8px`;
        select.setAttribute("aria-label", fieldLabel);
        select.disabled = this.isDisabled || Boolean(field.disabled);
        select.multiple = Boolean(config.multiple);
        for (const entry of config.options ?? []) {
          const option = document.createElement("option");
          option.value = typeof entry === "string" ? entry : entry.value;
          option.textContent =
            typeof entry === "string" ? entry : (entry.label ?? entry.value);
          select.append(option);
        }
        const current = this.formData[name];
        if (config.multiple) {
          for (const option of select.options) {
            option.selected =
              Array.isArray(current) && current.includes(option.value);
          }
        } else {
          select.value = String(current ?? "");
        }
        select.addEventListener("change", () =>
          this.updateValue(
            name,
            config.multiple
              ? [...select.selectedOptions].map((option) => option.value)
              : select.value
          )
        );
        return select;
      }
      /**
       * Home Assistant edits a multi-line text as it is and an object in its own
       * editor; the harness shows both as text, an object as JSON.
       */
      private renderTextArea(
        field: DemoFormSchema,
        selector: Record<string, unknown>,
        fieldLabel: string
      ): HTMLTextAreaElement | undefined {
        const name = field.name!;
        const isObject = "object" in selector;
        const text = selector.text as { multiline?: boolean } | undefined;
        if (!isObject && !text?.multiline) return undefined;
        const area = document.createElement("textarea");
        area.rows = 4;
        area.style.cssText =
          "padding:6px 9px;border:1px solid #aab2b8;border-radius:8px;font:12px monospace";
        area.setAttribute("aria-label", fieldLabel);
        area.disabled = this.isDisabled || Boolean(field.disabled);
        const current = this.formData[name];
        area.value = isObject
          ? JSON.stringify(current ?? {}, null, 2)
          : String(current ?? "");
        area.addEventListener("change", () => {
          if (!isObject) {
            this.updateValue(name, area.value);
            return;
          }
          try {
            this.updateValue(name, JSON.parse(area.value));
          } catch {
            // Not JSON yet: keep what was there, as the real editor does.
          }
        });
        return area;
      }
      private updateValue(name: string, value: unknown): void {
        this.formData = { ...this.formData, [name]: value };
        this.dispatchEvent(
          new CustomEvent("value-changed", {
            bubbles: true,
            composed: true,
            detail: { value: this.formData },
          })
        );
      }
    }
  );
};

if (!customElements.get("partial-panel-resolver")) {
  customElements.define(
    "partial-panel-resolver",
    class extends HTMLElement {
      _getRoutes(panels: Record<string, { component_name: string }>) {
        const load = async (): Promise<void> => defineForm();
        return {
          routes: Object.fromEntries(
            Object.entries(panels).map(([path, panel]) => [
              path,
              panel.component_name === "lovelace" ? { load } : {},
            ])
          ),
        };
      }
    }
  );
}

if (!customElements.get("ha-dialog")) {
  customElements.define(
    "ha-dialog",
    class extends HTMLElement {
      static get observedAttributes(): string[] {
        return ["header-title", "heading", "open"];
      }
      connectedCallback(): void {
        this.sync();
      }
      attributeChangedCallback(): void {
        this.sync();
      }
      set heading(value: string) {
        this.setAttribute("heading", value);
      }
      get heading(): string {
        return this.getAttribute("heading") ?? "";
      }
      set open(value: boolean) {
        this.toggleAttribute("open", value);
        this.sync();
      }
      get open(): boolean {
        return this.hasAttribute("open");
      }
      private sync(): void {
        this.setAttribute("role", "dialog");
        this.setAttribute("aria-modal", "true");
        const label = this.getAttribute("header-title") || this.heading;
        if (label) this.setAttribute("aria-label", label);
        this.hidden = !this.open;
        this.style.cssText =
          "position:fixed;inset:50% auto auto 50%;z-index:1000;display:block;width:min(560px,calc(100vw - 40px));max-height:calc(100vh - 40px);overflow:auto;transform:translate(-50%,-50%);border-radius:14px;background:#fff;box-shadow:0 24px 80px rgba(0,0,0,.35)";
      }
    }
  );
}

if (!customElements.get("ha-dialog-footer")) {
  customElements.define(
    "ha-dialog-footer",
    class extends HTMLElement {
      connectedCallback(): void {
        this.style.cssText =
          "display:flex;justify-content:flex-end;gap:8px;padding:14px 20px;border-top:1px solid #d8dde0";
      }
    }
  );
}

const now = "2026-09-24T12:00:00+00:00";
const sensorCardDefinition = ((): WidgetDefinition => {
  const definition = loadWidgetDefinitions("en").find(
    (widget) => widget.id === "sensor-card"
  );
  if (!definition) throw new Error("The sensor-card package is missing");
  return definition;
})();

const demoDashboard: Dashboard = {
  id: "demo",
  schemaVersion: 1,
  name: "Kitchen display",
  mode: "advanced",
  status: "draft",
  language: "en",
  display: {
    profileId: "solum-7-5",
    width: 800,
    height: 480,
    palette: "bwr",
    background: "white",
    padding: 20,
    snapSize: 5,
    rotation: 0,
    deviceId: "hallway",
    mediaAsDesigned: false,
  },
  items: [
    {
      id: "temperature",
      name: "Kitchen",
      kind: "widget",
      locked: false,
      hidden: false,
      widget: {
        type: "sensor-card",
        version: sensorCardDefinition.version,
        sources: { entities: [{ id: "sensor.kitchen_temperature" }] },
        options: optionDefaults(sensorCardDefinition),
      },
      frame: { x: 40, y: 40, width: 320, height: 180 },
      layout: { padding: 0 },
    },
  ],
  createdAt: now,
  updatedAt: now,
};

const hallwayDashboard: Dashboard = {
  id: "hallway",
  schemaVersion: 1,
  name: "Hallway overview",
  mode: "advanced",
  status: "ready",
  language: "en",
  display: {
    profileId: "custom",
    width: 1280,
    height: 800,
    palette: "spectra6",
    background: "white",
    padding: 0,
    snapSize: 5,
    rotation: 0,
    deviceId: null,
    mediaAsDesigned: false,
  },
  items: [
    {
      id: "reading",
      name: "Reading",
      kind: "primitive",
      locked: false,
      hidden: false,
      primitive: primitiveOf("text", {
        value: "21.4",
        x: 40,
        y: 40,
        size: 32,
        color: "black",
      }),
      expressions: { value: "{{ states('sensor.kitchen_temperature') }}" },
    },
    {
      id: "panel",
      name: "Panel",
      kind: "container",
      locked: false,
      hidden: false,
      x: 700,
      y: 100,
      width: 400,
      height: 300,
      grouped: false,
      background: { fill: "white", outline: "black", width: 2, radius: 0 },
      children: [
        {
          id: "chip",
          name: "Chip",
          kind: "primitive",
          locked: false,
          hidden: false,
          primitive: primitiveOf("rectangle", {
            x_start: 40,
            y_start: 40,
            x_end: 159,
            y_end: 99,
            fill: null,
            outline: "black",
            width: 2,
          }),
        },
        {
          id: "dot",
          name: "Dot",
          kind: "primitive",
          locked: false,
          hidden: false,
          primitive: primitiveOf("circle", {
            x: 300,
            y: 200,
            radius: 30,
            fill: null,
            outline: "black",
            width: 2,
          }),
        },
      ],
    },
    {
      id: "cluster",
      name: "Cluster",
      kind: "container",
      locked: false,
      hidden: false,
      x: 100,
      y: 500,
      width: 400,
      height: 150,
      grouped: true,
      background: null,
      children: [
        {
          id: "left",
          name: "Left",
          kind: "primitive",
          locked: false,
          hidden: false,
          primitive: primitiveOf("rectangle", {
            x_start: 0,
            y_start: 0,
            x_end: 159,
            y_end: 99,
            fill: null,
            outline: "black",
            width: 2,
          }),
        },
        {
          id: "right",
          name: "Right",
          kind: "primitive",
          locked: false,
          hidden: false,
          primitive: primitiveOf("rectangle", {
            x_start: 200,
            y_start: 0,
            x_end: 359,
            y_end: 99,
            fill: null,
            outline: "black",
            width: 2,
          }),
        },
      ],
    },
  ],
  createdAt: "2026-09-20T08:00:00+00:00",
  updatedAt: "2026-09-23T16:30:00+00:00",
};

const officeDashboard: Dashboard = {
  id: "office",
  schemaVersion: 1,
  name: "Office status",
  mode: "advanced",
  status: "draft",
  language: "en",
  display: {
    profileId: "custom",
    width: 320,
    height: 240,
    palette: "bw",
    background: "white",
    padding: 0,
    snapSize: 5,
    rotation: 0,
    deviceId: null,
    mediaAsDesigned: false,
  },
  items: [],
  createdAt: "2026-09-18T10:00:00+00:00",
  updatedAt: "2026-09-22T09:15:00+00:00",
};

/**
 * Pictures and dashboards a script (the promo screenshots) hands the harness: the picture
 * of a dashboard as the real renderer drew it, and the dashboards to list.
 */
interface PromoHooks {
  dashboards?: Dashboard[];
  images?: Record<string, string>;
  yamls?: Record<string, string>;
  /** Pixels the picture shows beyond the display, as the backend's preview does. */
  margin?: number;
  /** What the backend measured, where the harness's own guess would differ. */
  bounds?: Record<string, Box>;
  /** Where the renderer turned each rotated primitive about. */
  pivots?: Record<string, { x: number; y: number }>;
  /** Which displays the first answer has; the others are as good as not there. */
  devices?: string[];
  /** The names of displays that are set up and cannot be reached. */
  unavailable?: string[];
  /** A widget as the renderer drew it, by widget type, to show in a basic dashboard's region. */
  widgetPictures?: Record<string, string>;
}

const promo = window.__ODS_PROMO__;

const widgetPlacement = (item: WidgetItem): string => {
  const { x, y, width, height } = item.frame;
  const box = `x="${x}" y="${y}" width="${width}" height="${height}"`;
  const picture = promo?.widgetPictures?.[item.widget.type];
  if (picture) return `<image href="${picture}" ${box}/>`;
  const label = `x="${x + width / 2}" y="${y + height / 2}" text-anchor="middle"`;
  return [
    `<rect ${box} rx="3" fill="white" stroke="black"/>`,
    `<text ${label} font-family="Roboto" font-size="18">${item.widget.type}</text>`,
  ].join("");
};

/** A basic dashboard: the background, and a widget in each region that has one. */
const basicPreview = (dashboard: Dashboard): string => {
  const { width, height, background } = dashboard.display;
  const widgets = withRegionFrames(dashboard).items.flatMap((item) =>
    item.kind === "widget" ? [widgetPlacement(item)] : []
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${background}"/>${widgets.join("")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const preview = (dashboard: Dashboard): string => {
  const promoImage = promo?.images?.[dashboard.id];
  if (promoImage) return promoImage;
  if (dashboard.mode === "basic") return basicPreview(dashboard);
  const { width, height } = dashboard.display;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${dashboard.display.background}"/><rect x="8" y="8" width="388" height="149" rx="3" fill="white" stroke="black"/><circle cx="42" cy="94" r="10" fill="black"/><rect x="38" y="45" width="8" height="50" rx="4" fill="black"/><text x="225" y="52" text-anchor="middle" font-family="Roboto" font-size="22">${dashboard.items.length ? "Kitchen" : ""}</text><text x="225" y="116" text-anchor="middle" font-family="Roboto" font-size="58">21.4 °C</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const devicesOf = (ids: string[]): DisplayDevice[] =>
  allDevices.filter(({ id }) => ids.includes(id));

/** The displays that OpenDisplay has loaded, and the names of those it could not load. */
let displayDevices = promo?.devices ? devicesOf(promo.devices) : allDevices;
let unavailableDisplays = promo?.unavailable ?? [];

/** What the list of dashboards shows, drawn like the preview of the editor. */
const pictures = new MockPictures(
  preview,
  new URLSearchParams(location.search).has("hold-pictures")
);

/** QR capacity in bytes at the renderer's error correction, for versions 1 to 10. */
const QR_CAPACITY = [7, 14, 24, 34, 44, 58, 64, 84, 98, 119];

/**
 * How many modules wide the backend makes a QR code: it grows with the data.
 * The harness has no `qrcode` library, so this follows the capacity table.
 */
const qrModules = (data: string): number => {
  const bytes = new TextEncoder().encode(data).length;
  const version = QR_CAPACITY.findIndex((capacity) => bytes <= capacity) + 1;
  return 17 + 4 * (version || QR_CAPACITY.length);
};

/**
 * What the backend reports as item bounds. Text and QR codes are measured, not
 * computed from their fields, so the harness deliberately differs from the
 * panel's own first guess and tests can tell them apart.
 */
type Box = { x: number; y: number; width: number; height: number };

/** What the harness "measures" for the primitives whose size the backend measures. */
const measuredBox = (primitive: Primitive): Box | undefined => {
  if (primitive.type === "text") {
    return {
      x: primitive.x,
      y: primitive.y,
      width: Math.round(primitive.value.length * primitive.size * 0.55),
      height: Math.round(primitive.size * 1.4),
    };
  }
  if (primitive.type === "qrcode") {
    const side =
      (qrModules(primitive.data) + primitive.border * 2) * primitive.boxsize;
    return { x: primitive.x, y: primitive.y, width: side, height: side };
  }
  return undefined;
};

/** The size the harness reports for a leaf, in the coordinates the item stores. */
const leafBounds = (item: LeafItem): Box => {
  if (item.kind === "widget") return { ...item.frame };
  const primitive = withNumberTemplates(item);
  return primitiveBounds(primitive, measuredBox(primitive));
};

/**
 * The backend evaluates expressions; the harness only reads the simplest, `{{ 123 }}`,
 * so a test can see a position that differs from the stored literal.
 */
const NUMBER_TEMPLATE = /^\{\{\s*(-?\d+)\s*\}\}$/;

const withNumberTemplates = (item: PrimitiveItem): Primitive => {
  const resolved = { ...item.primitive };
  for (const [key, template] of Object.entries(item.expressions ?? {})) {
    const match = NUMBER_TEMPLATE.exec(template);
    if (match && key in resolved) {
      Object.assign(resolved, { [key]: Number(match[1]) });
    }
  }
  return resolved;
};

/** Where the fields of an item put it, relative to the container it is in. */
const storedBounds = (item: StudioItem): Box => {
  if (item.kind !== "container") return leafBounds(item);
  const { x, y, width, height } = item;
  return { x, y, width, height };
};

/**
 * What the backend reports as item bounds, on the display: a container's children
 * store coordinates relative to it, so their offsets are added. An automatic container
 * places its children itself, and nothing hidden has bounds anywhere below one.
 */
const collectBounds = (
  items: StudioItem[],
  offset: { x: number; y: number },
  result: Record<string, Box>,
  arranged = false,
  frames: Record<string, Box> = {}
): void => {
  for (const item of items) {
    if (arranged && item.hidden) continue;
    const box = frames[item.id] ?? storedBounds(item);
    const placed = { ...box, x: box.x + offset.x, y: box.y + offset.y };
    result[item.id] = placed;
    if (item.kind !== "container") continue;
    const automatic = isAutomatic(item);
    collectBounds(
      item.children,
      placed,
      result,
      arranged || automatic,
      automatic ? mockAutomaticFrames(item, box, storedBounds) : {}
    );
  }
};

const itemBounds = (dashboard: Dashboard): Record<string, Box> => {
  const result: Record<string, Box> = {};
  collectBounds(withRegionFrames(dashboard).items, { x: 0, y: 0 }, result);
  return result;
};

let dashboards = (
  promo?.dashboards ?? [demoDashboard, hallwayDashboard, officeDashboard]
).map((dashboard) => structuredClone(dashboard));
let layoutFramesReady = Promise.resolve();
let releaseLayoutFrames = (): void => {};
const calls: Array<Record<string, unknown>> = [];

/** What the backend finds wrong with dashboards an e2e test broke, by dashboard id. */
const dashboardErrors = new Map<string, string>();

/** Home Assistant rejects a command with a code and a message, not an `Error`. */
const notFound = () => ({ code: "not_found", message: "'demo'" });

/** The earlier versions of each dashboard, newest first, and what is wrong with some. */
const MAX_VERSIONS = 10;
const versionsOf = new Map<string, Dashboard[]>();
const versionErrors = new Map<string, string>();

const removeStored = (dashboardId: string): void => {
  versionsOf.delete(dashboardId);
  dashboards = dashboards.filter(({ id }) => id !== dashboardId);
  displays.tell();
};

const storedDashboard = (dashboardId: string): Dashboard => {
  const stored = dashboards.find(({ id }) => id === dashboardId);
  if (!stored) throw notFound();
  return stored;
};

/** Whether the disk is full for earlier versions, as an e2e test wants it. */
let versionsAreLost = false;

/** Keeps the version that a save replaces, as the backend does. */
const keepVersion = (replaced: Dashboard): void => {
  const others = versionsOf.get(replaced.id) ?? [];
  versionsOf.set(replaced.id, [replaced, ...others].slice(0, MAX_VERSIONS));
  const error = dashboardErrors.get(replaced.id);
  if (error !== undefined) versionErrors.set(replaced.updatedAt, error);
};

const usableVersion = (dashboardId: string, updatedAt: string): Dashboard => {
  const { id } = storedDashboard(dashboardId);
  const version = versionsOf
    .get(id)
    ?.find((entry) => entry.updatedAt === updatedAt);
  if (!version) {
    throw { code: "version_not_found", message: "no such version any more" };
  }
  const error = versionErrors.get(updatedAt);
  if (error !== undefined) throw { code: "invalid_dashboard", message: error };
  return version;
};

const hasChanged = (stored: Dashboard, saved: Dashboard): boolean =>
  dashboardErrors.has(stored.id) || !hasSameContent(stored, saved);

/** A valid edit replaces what is stored, broken or not, and is always a later version. */
const storeUpdate = (
  stored: Dashboard,
  content: Dashboard,
  mustKeepVersion = false
): SavedDashboard => {
  const later = new Date(Date.parse(stored.updatedAt) + 1);
  const saved: Dashboard = {
    ...withFullSides(content),
    id: stored.id,
    createdAt: stored.createdAt,
    updatedAt: later.toISOString().replace("Z", "+00:00"),
  };
  const versionLost = hasChanged(stored, saved) && versionsAreLost;
  if (versionLost && mustKeepVersion) {
    throw { code: "version_not_kept", message: "the version cannot be stored" };
  }
  if (hasChanged(stored, saved) && !versionLost) keepVersion(stored);
  dashboards = dashboards.map((item) => (item.id === saved.id ? saved : item));
  dashboardErrors.delete(saved.id);
  displays.tell();
  return { dashboard: saved, versionLost };
};

/** The dashboards as the backend sorts them out: those that can be used, and the others. */
const mockLibrary = () => ({
  dashboards: dashboards
    .filter(({ id }) => !dashboardErrors.has(id))
    .map((item) => withInstalledVersions(item, installedWidgets("en"))),
  brokenDashboards: dashboards.flatMap(
    ({ id, name, updatedAt }): BrokenDashboard[] => {
      const error = dashboardErrors.get(id);
      return error === undefined ? [] : [{ id, name, updatedAt, error }];
    }
  ),
});

const packages = new MockPackages(() => pictures.reload());

const helloWidget = (): WidgetDefinition => ({
  ...sensorCardDefinition,
  id: "hello-world",
  name: "Hello world",
  description: "Says hello.",
  icon: "mdi:hand-wave",
  category: "Examples",
  builtin: false,
  origin: "user",
  preview: null,
  sources: [],
  options: [],
});

const fromAcme = { origin: "acme_solar", originName: "Acme Solar" };

/** An Inklet of another integration. */
const solarWidget = (): WidgetDefinition => ({
  ...helloWidget(),
  ...fromAcme,
  id: "acme-solar-today",
  name: "Solar today",
});

/** An Inklet with a source that is no entity and one with a filter nobody knows. */
const roomsWidget = (): WidgetDefinition => ({
  ...helloWidget(),
  id: "rooms",
  name: "Rooms",
  sources: sharedEntities.packages.panel.map((source) => ({
    ...source,
    required: false,
    perSource: [],
  })),
});

const noticeWidgets = (): WidgetDefinition[] => {
  if (packages.has("notice-2")) {
    return [noticeWidget(helloWidget(), "2.0.0")];
  }
  return packages.has("notice") ? [noticeWidget(helloWidget(), "1.0.0")] : [];
};

const installedWidgets = (language: string): WidgetDefinition[] => [
  ...loadWidgetDefinitions(language),
  ...(packages.has("hello") ? [helloWidget()] : []),
  ...(packages.has("acme") ? [solarWidget()] : []),
  ...(packages.has("rooms") ? [roomsWidget()] : []),
  ...noticeWidgets(),
  ...packages.uploads.widgets(helloWidget()),
];

const widgetErrors = (): WidgetLoadError[] => [
  ...(packages.has("broken")
    ? [
        {
          folder: "broken",
          message: "broken/widget.yml: api: unsupported widget API 2",
          origin: "user",
        },
      ]
    : []),
  ...(packages.has("acme")
    ? [
        {
          ...fromAcme,
          folder: "acme_solar_roof",
          message: "From Acme Solar: No module named roof",
        },
      ]
    : []),
  ...packages.uploads.errors(),
];

/** What a reload answers, and `list_widgets` after it. */
const widgetCatalog = (): WidgetCatalog => ({
  widgetsRevision: packages.revision,
  widgets: installedWidgets(hass.language),
  widgetErrors: widgetErrors(),
  ...mockLibrary(),
});

const dashboardsWithWidget = (id: string) =>
  dashboards
    .filter(({ items }) =>
      allItems(items).some(
        (item) => item.kind === "widget" && item.widget.type === id
      )
    )
    .map((dashboard) => ({ id: dashboard.id, name: dashboard.name }));

/** Installs an upload as the backend does, without a look at what is in it. */
const installUpload = (message: Record<string, unknown>) => {
  const before = packages.uploads.packages.installed;
  const { id, breaks = [], failsInPlace } = packages.uploads.install(message);
  const broken = dashboards.filter((dashboard) =>
    breaks.includes(dashboard.id)
  );
  if (broken.length > 0 && message.accept_broken !== true) {
    packages.uploads.packages.installed = before;
    throw refusal("dashboards_would_break", "some cannot be used", {
      dashboards: broken.map((one) => ({ id: one.id, name: one.name })),
      templates: [],
      widgets: [],
    });
  }
  for (const one of broken) dashboardErrors.set(one.id, "unknown option size");
  packages.reload();
  if (failsInPlace !== undefined) {
    const folder = id.replaceAll("-", "_");
    const details = { folder, reason: failsInPlace };
    throw refusal("not_reloaded", "It is installed", details);
  }
  return { id, ...widgetCatalog() };
};

const removePackage = ({ folder, force }: Record<string, unknown>) => {
  const usedBy = dashboardsWithWidget(String(folder).replaceAll("_", "-"));
  if (usedBy.length > 0 && force !== true) {
    const integration = packages.uploads.successorOf(String(folder));
    const details = {
      usedBy,
      templates: [],
      widgets: [],
      ...(integration && { integration, takesOver: true }),
    };
    throw refusal("package_in_use", "it is needed", details);
  }
  packages.remove(String(folder));
  packages.reload();
  return widgetCatalog();
};

/** The entities the backend would report for the templates of a dashboard. */
const expressionEntities = (dashboard: Dashboard): string[] => [
  ...new Set(
    dashboard.items.flatMap((item) =>
      Object.values(item.expressions ?? {}).flatMap((template) =>
        [...template.matchAll(/states\('([^']+)'\)/g)].map((match) => match[1])
      )
    )
  ),
];
// --- fonts ----------------------------------------------------------------------------------

/** A font the harness pretends the renderer has; `file` is a real font the browser loads. */
interface MockFont {
  name: string;
  family: string;
  style: string;
  bundled: boolean;
  size: number;
  file: string;
}

const INSTALLED_FILES = [robotoItalic, robotoThin, robotoBlack, robotoMono];

let mockFonts: MockFont[] = [
  {
    name: "ppb.ttf",
    family: "Poppins",
    style: "Bold",
    bundled: true,
    size: 158_000,
    file: robotoBold,
  },
  {
    name: "rbm.ttf",
    family: "Roboto Mono",
    style: "Bold",
    bundled: true,
    size: 114_000,
    file: robotoMonoBold,
  },
  ...[
    ["Carlito-Regular.ttf", "Carlito", "Regular", 628_032, robotoRegular],
    ["Carlito-Bold.ttf", "Carlito", "Bold", 682_468, robotoBold],
    [
      "AtkinsonHyperlegible-Regular.ttf",
      "Atkinson Hyperlegible",
      "Regular",
      54_348,
      robotoRegular,
    ],
    [
      "AtkinsonHyperlegible-Bold.ttf",
      "Atkinson Hyperlegible",
      "Bold",
      55_256,
      robotoBold,
    ],
    ["Inter-SemiBold.ttf", "Inter", "SemiBold", 419_744, robotoRegular],
    ["IBMPlexMono-Medium.ttf", "IBM Plex Mono", "Medium", 136_704, robotoMono],
    [
      "BarlowCondensed-Bold.ttf",
      "Barlow Condensed",
      "Bold",
      109_912,
      robotoBold,
    ],
  ].map(([name, family, style, size, file]) => ({
    name: String(name),
    family: String(family),
    style: String(style),
    bundled: true,
    size: Number(size),
    file: String(file),
  })),
];

const dashboardsUsing = (font: string): Array<{ id: string; name: string }> =>
  dashboards
    .filter((dashboard) =>
      allItems(dashboard.items).some((item) =>
        item.kind === "primitive"
          ? Reflect.get(item.primitive, "font") === font
          : item.kind === "widget" && item.widget.options.font === font
      )
    )
    .map(({ id, name }) => ({ id, name }));

const describeFonts = (): FontInfo[] =>
  mockFonts.map((font) => ({
    name: font.name,
    family: font.family,
    style: font.style,
    bundled: font.bundled,
    size: font.size,
    version: 1,
    usedBy: dashboardsUsing(font.name),
  }));

const mockInstallation = (): MockInstallation => ({
  widgets: installedWidgets("en").map(({ id }) => id),
  fonts: mockFonts.map(({ name }) => name),
  defaults: Object.fromEntries(
    installedWidgets("en").map((widget) => [widget.id, optionDefaults(widget)])
  ),
  sources: Object.fromEntries(
    installedWidgets("en").map(({ id, sources }) => [id, sources])
  ),
  entities: Object.keys(hass.states ?? {}),
});

const refuse = (code: string, message: string): Promise<never> =>
  Promise.reject({ code, message });

const refuseLayout = (): Promise<never> =>
  refuse("layout_does_not_fit", "layout does not fit the display");

const installMockFont = (
  message: Record<string, unknown>
): Promise<unknown> => {
  const filename = String(message.filename);
  if (!/\.(ttf|otf)$/i.test(filename)) {
    return refuse(
      "unsupported_type",
      "Only .ttf and .otf files can be installed"
    );
  }
  if (filename.startsWith("broken")) {
    return refuse("invalid_font", `${filename} is not a font`);
  }
  if (mockFonts.some((font) => font.name === filename)) {
    return refuse("font_exists", `A font ${filename} is already installed`);
  }
  const [family, style = "Regular"] = filename
    .replace(/\.[^.]+$/, "")
    .split("-");
  mockFonts = [
    ...mockFonts,
    {
      name: filename,
      family,
      style,
      bundled: false,
      size: Math.floor((String(message.data).length * 3) / 4),
      file: INSTALLED_FILES[mockFonts.length % INSTALLED_FILES.length],
    },
  ];
  return Promise.resolve({ fonts: describeFonts() });
};

const deleteMockFont = (message: Record<string, unknown>): Promise<unknown> => {
  const name = String(message.name);
  const font = mockFonts.find((candidate) => candidate.name === name);
  if (!font) return refuse("not_found", `There is no installed font ${name}`);
  if (font.bundled) return refuse("bundled_font", `${name} cannot be removed`);
  if (dashboardsUsing(name).length > 0 && message.force !== true) {
    return refuse("font_in_use", `${name} is used by a dashboard`);
  }
  mockFonts = mockFonts.filter((candidate) => candidate.name !== name);
  return Promise.resolve({ fonts: describeFonts() });
};

/** What the backend tells the panel a grid may be; the same numbers as `basic_layout.py`. */
const LAYOUT_LIMITS = {
  minLines: 1,
  maxLines: 12,
  defaultGap: 8,
  maxGap: 64,
  maxSize: 100_000,
  maxSplits: 144,
};

/** `?lang=pl` shows the panel in another language, to look at a translation. */
const language =
  new URLSearchParams(window.location.search).get("lang") ?? "en";

/** What `hass.fetchWithAuth` gives the panel: the file of a mock font, no icon font. */
const fetchMockFile = async (path: string): Promise<Response> => {
  const name = decodeURIComponent(
    path.split("?")[0].replace("/api/opendisplay_studio/fonts/", "")
  );
  const font = mockFonts.find((candidate) => candidate.name === name);
  // The icon font is asked for from the network: a test can answer it.
  if (path.includes("/icon-font")) return fetch(path);
  if (!path.includes("/fonts/") || !font) {
    return new Response(null, { status: 404 });
  }
  return fetch(font.file);
};

// Keep YAML copies local to each built test page. Manual development uses the system clipboard.
if (import.meta.env.PROD) {
  let text = "";
  navigator.clipboard.writeText = async (value) => {
    text = value;
  };
  navigator.clipboard.readText = async () => text;
}

/** With `?asleep` every display sleeps until a test, or somebody in the console, wakes it. */
const harness = new URLSearchParams(window.location.search);
const deliveries = new MockDeliveries(
  harness.has("asleep"),
  !harness.has("no-subscription")
);

const displays = new MockDisplays(
  () => displayDevices,
  () => dashboards
);

/** The picture as its display gets it, and where the dashboard is if a frame hides something. */
const drawnOnDisplay = (dashboard: Dashboard) => {
  const { display } = dashboard;
  const imageUrl = preview(dashboard);
  const framed = framedAnswer(display, displays.marginsOf(display.deviceId));
  if (!framed) return { imageUrl };
  return { imageUrl: framedPicture(imageUrl, display, framed.fit), ...framed };
};
const connection = new MockConnection();
const lastSends = new MockSends();
const templates = new MockTemplates();
const subscriptions = new Map([
  ["opendisplay_studio/subscribe_displays", displays.subscribe],
  ["opendisplay_studio/subscribe_sends", lastSends.subscribe],
  ["opendisplay_studio/subscribe_group_templates", templates.subscribe],
  ["opendisplay_studio/subscribe_widgets", packages.subscribe],
]);
const subscribeMessage: HomeAssistant["connection"]["subscribeMessage"] = (
  callback,
  message,
  options
) => {
  const subscribe =
    subscriptions.get(String(message.type)) ?? deliveries.subscribeMessage;
  return subscribe(callback, message, options);
};

/** The displays that no picture gets to, or all of them. */
let refusedDisplays: string[] | "all" = [];
const refusesSend = (deviceId: unknown): boolean =>
  refusedDisplays === "all" || refusedDisplays.includes(String(deviceId));
const REFUSED = "The display refused it";

/** What the backend answers to a send: one result for each display, and what it asks for. */
const sentTo = (dashboard: Dashboard, deviceIds: string[]): SentToDisplays => ({
  results: deviceIds.map((deviceId) => {
    if (refusesSend(deviceId)) return { deviceId, error: REFUSED };
    const delivery = deliveries.send(deviceId, {
      dashboardId: dashboard.id,
      dashboardName: dashboard.name,
    });
    return { deviceId, delivery, isReplaced: false };
  }),
  sourcePrompts: widgetsAwaitingSources(
    dashboard.items,
    installedWidgets(hass.language)
  ).map((item) => item.name),
});

/** What the backend answers when the picture of an earlier send is sent again. */
const resend = (
  message: Record<string, unknown>
): Pick<SentDashboard, "delivery" | "isReplaced"> => {
  const deviceId = String(message.device_id);
  if (refusesSend(deviceId)) throw refusal("send_failed", REFUSED);
  const { dashboardName } = lastSends.resend(
    deviceId,
    String(message.send_id),
    String(message.digest)
  );
  // An old picture does not make the display up to date with its dashboard.
  displays.change(deviceId, { lastDashboardId: undefined });
  const delivery = deliveries.send(deviceId, {
    dashboardId: "",
    dashboardName,
  });
  return { delivery, isReplaced: false };
};

const hass: HomeAssistant = {
  language,
  connection: {
    addEventListener: connection.addEventListener,
    removeEventListener: connection.removeEventListener,
    subscribeMessage,
  },
  fetchWithAuth: fetchMockFile,
  states: {
    "sensor.kitchen_temperature": {
      state: "21.4",
      attributes: {
        friendly_name: "Kitchen temperature",
        unit_of_measurement: "°C",
      },
    },
    "sensor.kitchen_power": {
      state: "42",
      attributes: { friendly_name: "Kitchen power" },
    },
    "climate.hall": {
      state: "heat",
      attributes: {
        friendly_name: "Hall",
        temperature: 21.5,
        current_temperature: 19,
      },
    },
    "calendar.family": { state: "off" },
    "camera.garden": { state: "idle" },
    "weather.home": { state: "sunny" },
  },
  async callWS<T>(message: Record<string, unknown>): Promise<T> {
    calls.push(structuredClone(message));
    if (message.type === "opendisplay_studio/bootstrap") {
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      return {
        version: "0.3.0",
        ...widgetCatalog(),
        primitives: primitiveDefinitions,
        fonts: describeFonts(),
        layoutLimits: LAYOUT_LIMITS,
        dashboardLanguages: ["de", "en", "pl"],
      } as T;
    }
    if (message.type === "opendisplay_studio/layout_frames") {
      await layoutFramesReady;
      const { width, height, padding, layout } = message as unknown as {
        width: number;
        height: number;
        padding: number;
        layout: GridLayout;
      };
      const display = { ...demoDashboard.display, width, height, padding };
      if (!hasRoomFor({ layout, display })) return refuseLayout();
      return mockLayoutFrames({ layout, display }) as T;
    }
    if (message.type === "opendisplay_studio/list_fonts") {
      return { fonts: describeFonts() } as T;
    }
    if (message.type === "opendisplay_studio/install_font") {
      return installMockFont(message) as Promise<T>;
    }
    if (message.type === "opendisplay_studio/delete_font") {
      return deleteMockFont(message) as Promise<T>;
    }
    if (message.type === "opendisplay_studio/list_icons") {
      return {
        icons: ICON_NAMES,
        glyphs: Object.fromEntries(
          ICON_NAMES.map((name, index) => [name, 0xf0000 + index])
        ),
      } as T;
    }
    if (message.type === "opendisplay_studio/preview_sending") {
      const dashboard = message.dashboard as Dashboard;
      if (!layoutFits(dashboard)) return refuseLayout();
      return {
        imageUrl: drawnOnDisplay(dashboard).imageUrl,
        sourcePrompts: widgetsAwaitingSources(
          dashboard.items,
          installedWidgets(hass.language)
        ).map((item) => item.name),
      } as T;
    }
    if (message.type === "opendisplay_studio/send_to_device") {
      const dashboard = message.dashboard as Dashboard;
      const { results, sourcePrompts } = sentTo(dashboard, [
        String(dashboard.display.deviceId),
      ]);
      const [{ delivery, isReplaced, error }] = results;
      if (error) return refuse("send_failed", error);
      return { sourcePrompts, delivery, isReplaced } as T;
    }
    if (message.type === "opendisplay_studio/sent_picture") {
      return lastSends.picture(
        String(message.device_id),
        String(message.send_id)
      ) as T;
    }
    if (message.type === "opendisplay_studio/resend_picture") {
      return resend(message) as T;
    }
    if (message.type === "opendisplay_studio/send_to_displays") {
      return sentTo(
        message.dashboard as Dashboard,
        message.device_ids as string[]
      ) as T;
    }
    if (message.type === "opendisplay_studio/send_orientation_card") {
      if (!displayDevices.some(({ id }) => id === message.device_id)) {
        throw { code: "no_device", message: "The display is not available" };
      }
      deliveries.send(String(message.device_id), {
        dashboardId: "",
        dashboardName: "",
      });
      return null as T;
    }
    if (message.type === "opendisplay_studio/export_dashboard") {
      const file = exportedFile(message.dashboard as Dashboard, now);
      return { file } as T;
    }
    if (message.type === "opendisplay_studio/prepare_import") {
      return preparedImport(
        message.file,
        {
          mode: message.mode as Dashboard["mode"],
          display: message.display as Dashboard["display"],
        },
        (message.choices ?? {}) as Partial<ImportChoices>,
        mockInstallation()
      ) as T;
    }
    if (message.type === "opendisplay_studio/export_group") {
      const { group, display } = message as unknown as {
        group: ContainerItem;
        display: Display;
      };
      return { file: exportedGroup(group, display, now) } as T;
    }
    if (message.type === "opendisplay_studio/prepare_group") {
      return preparedGroup(
        message.file,
        message.display as Display,
        (message.choices ?? {}) as Partial<ImportChoices>,
        mockInstallation(),
        primitiveDefinitions
      ) as T;
    }
    if (message.type === "opendisplay_studio/change_display") {
      const dashboard = message.dashboard as Dashboard;
      if (!layoutFits(dashboard)) return refuseLayout();
      return changedDisplay(
        dashboard,
        message.display as Display,
        message.colorMap as Record<string, string> | undefined
      ) as T;
    }
    if (message.type === "opendisplay_studio/read_dashboard_file") {
      return readNewDashboard(
        message.file,
        mockInstallation(),
        (message.choices ?? {}) as Partial<ImportChoices>,
        message.mode as Dashboard["mode"] | undefined
      ) as T;
    }
    if (message.type === "opendisplay_studio/list_starters") {
      const { width, height, padding, palette, language } =
        message as unknown as StarterRequest;
      const request = { width, height, padding, palette, language };
      return { starters: offeredStarters(request) } as T;
    }
    if (message.type === "opendisplay_studio/list_devices") {
      return {
        devices: displayDevices,
        unavailable: unavailableDisplays,
        uploadSettings,
      } as T;
    }
    if (message.type === "opendisplay_studio/set_display_schedule") {
      return displays.setSchedule(message) as T;
    }
    if (message.type === "opendisplay_studio/set_display_margins") {
      return displays.setMargins(message) as T;
    }
    if (message.type === "opendisplay_studio/set_display_battery_mark") {
      return displays.setBatteryMark(message) as T;
    }
    if (
      message.type === "opendisplay_studio/pause_display" ||
      message.type === "opendisplay_studio/resume_display"
    ) {
      return displays.changePause(message) as T;
    }
    if (message.type === "opendisplay_studio/set_display_rule") {
      return displays.setRule(message) as T;
    }
    if (message.type === "opendisplay_studio/delete_display_rule") {
      return displays.deleteRule(message) as T;
    }
    if (message.type === "opendisplay_studio/end_display_rules") {
      return displays.endRules(message) as T;
    }
    if (message.type === "opendisplay_studio/reload_widgets") {
      packages.reload();
      return widgetCatalog() as T;
    }
    if (message.type === "opendisplay_studio/review_widget_package") {
      const { uploads } = packages;
      return uploads.review(String(message.data), dashboardsWithWidget) as T;
    }
    if (message.type === "opendisplay_studio/install_widget_package") {
      return installUpload(message) as T;
    }
    if (message.type === "opendisplay_studio/remove_widget_package") {
      return removePackage(message) as T;
    }
    if (message.type === "opendisplay_studio/list_widgets") {
      return widgetCatalog() as T;
    }
    if (message.type === "opendisplay_studio/migrate_widgets") {
      const widgets = (message.widgets as WidgetConfig[]).map((widget) =>
        migratedWidget(widget, installedWidgets("en"))
      );
      return { widgets } as T;
    }
    if (message.type === "opendisplay_studio/export_broken_dashboard") {
      const { dashboard_id } = message;
      if (!dashboardErrors.has(String(dashboard_id))) throw notFound();
      return { record: dashboards.find(({ id }) => id === dashboard_id) } as T;
    }
    if (message.type === "opendisplay_studio/compose_preview") {
      const dashboard = message.dashboard as Dashboard;
      if (!layoutFits(dashboard)) return refuseLayout();
      const problem = dashboardErrors.get(dashboard.id);
      if (problem) throw { code: "invalid_dashboard", message: problem };
      const yaml = allItems(dashboard.items)
        .filter((item) => item.kind !== "container")
        .map((item) =>
          item.kind === "primitive"
            ? `- type: ${item.primitive.type}`
            : "- type: rectangle\n- type: icon\n- type: text"
        )
        .join("\n");
      return {
        ...drawnOnDisplay(dashboard),
        ...(displays.needsBatteryMark(dashboard.display.deviceId) && {
          batteryMark: true,
        }),
        margin: promo?.margin ?? 0,
        yaml: promo?.yamls?.[dashboard.id] ?? yaml,
        exampleItems: widgetsAwaitingSources(
          dashboard.items,
          installedWidgets(hass.language)
        ).map((item) => item.id),
        itemBounds: promo?.bounds ?? itemBounds(dashboard),
        itemPivots: promo?.pivots,
        warnings: renderWarnings,
        dependencies: {
          entities: expressionEntities(dashboard),
          domains: [],
          allStates: false,
          usesTime: false,
        },
        timings: {
          queue: 0.1,
          data: 0.2,
          compile: 0.3,
          render: 7.4,
          encode: 1.2,
          pipeline: 9.2,
        },
      } as T;
    }
    if (message.type === "opendisplay_studio/free_container") {
      const dashboard = message.dashboard as Dashboard;
      const container = findItem(dashboard.items, String(message.container_id));
      if (container?.kind !== "container") throw notFound();
      const bounds = itemBounds(dashboard);
      return mockFreedContainer(container, bounds, storedBounds) as T;
    }
    if (message.type === "opendisplay_studio/convert_widget") {
      const { items } = message.dashboard as Dashboard;
      const item = findItem(items, String(message.item_id));
      if (item?.kind !== "widget") throw notFound();
      const bounds = itemBounds(message.dashboard as Dashboard)[item.id];
      const { x, y } = locate(items, item.id)?.offset ?? { x: 0, y: 0 };
      const frame = { ...bounds, x: bounds.x - x, y: bounds.y - y };
      return {
        container: mockConvertedWidget(item, frame, primitiveDefinitions),
      } as T;
    }
    if (message.type === "opendisplay_studio/create_dashboard") {
      const sent = message.dashboard as Dashboard;
      if (!layoutFits(sent)) return refuseLayout();
      const dashboard = {
        ...(message.as_advanced ? asAdvanced(sent) : withRegionFrames(sent)),
        id: createId(),
        createdAt: now,
        updatedAt: now,
      };
      dashboards = [...dashboards, dashboard];
      return { dashboard } as T;
    }
    if (message.type === "opendisplay_studio/update_dashboard") {
      const stored = storedDashboard(String(message.dashboard_id));
      const dashboard = withInstalledVersions(
        message.dashboard as Dashboard,
        installedWidgets("en")
      );
      if (dashboard.updatedAt !== stored.updatedAt) {
        return refuse("dashboard_changed", "the dashboard was saved since");
      }
      if (!layoutFits(dashboard)) return refuseLayout();
      return storeUpdate(stored, dashboard, message.overwrite === true) as T;
    }
    if (message.type === "opendisplay_studio/get_dashboard") {
      const dashboard = storedDashboard(String(message.dashboard_id));
      const brokenDashboard = mockLibrary().brokenDashboards.find(
        ({ id }) => id === dashboard.id
      );
      return (brokenDashboard ? { brokenDashboard } : { dashboard }) as T;
    }
    if (message.type === "opendisplay_studio/dashboard_picture") {
      const dashboard = storedDashboard(String(message.dashboard_id));
      if (dashboardErrors.has(dashboard.id)) throw notFound();
      return pictures.answer(dashboard, message.draw === true) as T;
    }
    if (message.type === "opendisplay_studio/list_versions") {
      const { id } = storedDashboard(String(message.dashboard_id));
      const versions = (versionsOf.get(id) ?? []).map(
        ({ updatedAt, name, status }): DashboardVersion => {
          const error = versionErrors.get(updatedAt) ?? "";
          return { updatedAt, name, status, error };
        }
      );
      return { versions } as T;
    }
    if (message.type === "opendisplay_studio/preview_version") {
      const { dashboard_id: dashboardId, version } = message;
      const dashboard = usableVersion(String(dashboardId), String(version));
      return { imageUrl: preview(dashboard) } as T;
    }
    if (message.type === "opendisplay_studio/restore_version") {
      const { dashboard_id: dashboardId, version } = message;
      const content = usableVersion(String(dashboardId), String(version));
      const stored = storedDashboard(String(dashboardId));
      if (message.updated_at !== stored.updatedAt) {
        return refuse("dashboard_changed", "the dashboard was saved since");
      }
      return { dashboard: storeUpdate(stored, content, true).dashboard } as T;
    }
    if (message.type === "opendisplay_studio/delete_dashboard") {
      if (!dashboards.some(({ id }) => id === message.dashboard_id)) {
        throw notFound();
      }
      removeStored(String(message.dashboard_id));
      return {} as T;
    }
    const answer = templates.answer(message);
    if (answer) return answer as T;
    throw new Error(`Unsupported command ${String(message.type)}`);
  },
};

const panel = document.querySelector("ods-app") as HTMLElement & {
  hass: HomeAssistant;
};

const cloneData = <T>(value: T): T => structuredClone(value);
let renderWarnings: RenderWarning[] = [];
let hassRevision = 0;
const assignFreshHass = (): void => {
  hassRevision += 1;
  panel.hass = {
    ...hass,
    states: { ...hass.states },
    language: hass.language,
  };
};

declare global {
  interface Window {
    __ODS_PROMO__?: PromoHooks;
    __ODS_E2E__: {
      calls: () => Array<Record<string, unknown>>;
      dashboards: () => Dashboard[];
      replaceHass: () => void;
      setState: (entityId: string, state: string) => void;
      installPackage: (name: MockPackage) => void;
      uninstallPackage: (name: MockPackage) => void;
      /** Copies a package to the folder by hand; the next reload finds it. */
      copyPackage: (upload: MockUpload) => void;
      /** From the next reload on, a dashboard fails validation; no error repairs it. */
      breakDashboard: (dashboardId: string, error?: string) => void;
      /** From now on only these devices are there, each with the width and height. */
      resizeDevices: (sizes: Record<string, [number, number]>) => void;
      /** From now on these devices are there, and displays of these names out of reach. */
      setDevices: (ids: string[], unavailable: string[]) => void;
      /** Lets the next answers about the frames of a layout wait until they are released. */
      holdLayoutFrames: () => void;
      releaseLayoutFrames: () => void;
      /** Deletes a dashboard behind the panel's back, as another window does. */
      deleteElsewhere: (dashboardId: string) => void;
      /** What the next previews tell; the mock draws nothing, so it finds none itself. */
      setWarnings: (warnings: RenderWarning[]) => void;
      /** Saves a dashboard with some changes behind the panel's back. */
      saveElsewhere: (dashboardId: string, changes: Partial<Dashboard>) => void;
      /** Lets saves lose the version they replace, or keep it again. */
      loseVersions: (lost: boolean) => void;
      hassRevision: () => number;
      /** Ends the oldest drawing for the list that `?hold-pictures` holds back. */
      finishPicture: (error?: string) => void;
      /** The display wakes up and gets the picture that waits for it. */
      wakeDisplay: (deviceId: string) => void;
      dropPicture: (deviceId: string, reason: Delivery["reason"]) => void;
      /** Another window sends a dashboard of this name to the display. */
      sendElsewhere: (deviceId: string, name: string) => void;
      /** From now on every send to a display fails. */
      /** From now on these displays get no picture, or none does. */
      refuseSends: (deviceIds?: string[]) => void;
      acceptSends: () => void;
      deliveryListeners: (deviceId: string) => number;
      /** What the backend knows about the displays and what they show by themselves. */
      displays: Pick<
        MockDisplays,
        "change" | "loseSchedules" | "refuse" | "listening"
      >;
      /** The connection to Home Assistant breaks, or is there again. */
      connection: Pick<MockConnection, "lose" | "restore">;
      /** The group templates that are stored. */
      templates: Pick<MockTemplates, "set" | "lose" | "listening">;
      /** What the backend remembers of the last sends to each display. */
      lastSends: Pick<
        MockSends,
        "set" | "setPicture" | "refuse" | "beLate" | "listening"
      >;
    };
  }
}
window.__ODS_E2E__ = {
  calls: () => cloneData(calls),
  dashboards: () => cloneData(dashboards),
  replaceHass: assignFreshHass,
  installPackage: (name) => {
    packages.install(name);
  },
  uninstallPackage: (name) => {
    packages.uninstall(name);
  },
  copyPackage: (upload) => {
    packages.uploads.put({ upload, data: "copied by hand" });
  },
  breakDashboard: (dashboardId, error) => {
    if (error === undefined) dashboardErrors.delete(dashboardId);
    else dashboardErrors.set(dashboardId, error);
  },
  resizeDevices: (sizes) => {
    displayDevices = displayDevices.flatMap((device) => {
      const size = sizes[device.id];
      return size ? [{ ...device, width: size[0], height: size[1] }] : [];
    });
  },
  setDevices: (ids, unavailable) => {
    displayDevices = devicesOf(ids);
    unavailableDisplays = unavailable;
  },
  holdLayoutFrames: () => {
    layoutFramesReady = new Promise((resolve) => {
      releaseLayoutFrames = resolve;
    });
  },
  releaseLayoutFrames: () => releaseLayoutFrames(),
  deleteElsewhere: removeStored,
  saveElsewhere: (dashboardId, changes) => {
    const stored = storedDashboard(dashboardId);
    storeUpdate(stored, { ...stored, ...changes });
  },
  setState: (entityId, state) => {
    hass.states = { ...hass.states, [entityId]: { state } };
    assignFreshHass();
  },
  setWarnings: (warnings) => {
    renderWarnings = warnings;
  },
  loseVersions: (lost) => {
    versionsAreLost = lost;
  },
  hassRevision: () => hassRevision,
  finishPicture: (error) => pictures.finish(error),
  wakeDisplay: (deviceId) => deliveries.end(deviceId, "delivered"),
  dropPicture: (deviceId, reason) =>
    deliveries.end(deviceId, "dropped", reason),
  sendElsewhere: (deviceId, name) =>
    void deliveries.send(deviceId, { dashboardId: name, dashboardName: name }),
  refuseSends: (deviceIds) => {
    refusedDisplays = deviceIds ?? "all";
  },
  acceptSends: () => {
    refusedDisplays = [];
  },
  deliveryListeners: (deviceId) => deliveries.listening(deviceId),
  displays,
  connection,
  templates,
  lastSends,
};

// Home Assistant assigns `hass` after the custom panel has connected and then
// replaces the object on every state update. Reproduce that lifecycle here.
window.setTimeout(assignFreshHass, 10);
window.setTimeout(assignFreshHass, 25);
