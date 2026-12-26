import { refusal } from "./dev-refusal";
import type {
  PackageChange,
  PackageReview,
  WidgetDefinition,
  WidgetLoadError,
} from "./types";

/**
 * What a package holds in the harness, which cannot open a ZIP file: this as JSON. The checks
 * and the installation of the real backend are tested there.
 */
export interface MockUpload {
  id: string;
  name: string;
  /** What its translation calls it. The review knows only the name of the file. */
  translatedName?: string;
  version: string;
  author?: string;
  description?: string;
  preview?: string;
  /** The dashboards that cannot be used with it, by ID. */
  breaks?: string[];
  /** It is installed, but does not load there for this reason. */
  failsInPlace?: string;
  /** The name of the integration that brings an Inklet with this ID. */
  comesWith?: string;
  /** Its installed folder has a `.git`. */
  isCheckout?: boolean;
}

interface Package {
  upload: MockUpload;
  /** The file it came from. */
  data: string;
}

/** What is in the folder of the user after uploads, by ID, and what the last reload found. */
export interface UploadedPackages {
  installed: Package[];
  loaded: Package[];
}

/** The last number of a version decides, as far as the harness goes. */
const compare = (one: string, other: string): number =>
  one.localeCompare(other, "en", { numeric: true });

const digestOf = (data: string): string => `digest of ${data}`;

const readUpload = (data: string): MockUpload => {
  const bytes = Uint8Array.from(atob(data), (sign) => sign.charCodeAt(0));
  const text = new TextDecoder().decode(bytes);
  if (!text.startsWith("{")) {
    throw refusal("invalid_package", "The ZIP file cannot be read: not a zip");
  }
  return JSON.parse(text) as MockUpload;
};

/** Stands in for the packages that are uploaded, replaced and removed in Settings. */
export class MockUploads {
  public packages: UploadedPackages = { installed: [], loaded: [] };

  public review(
    data: string,
    usedBy: (id: string) => Array<{ id: string; name: string }>
  ): PackageReview {
    const { id, name, version, ...more } = readUpload(data);
    if (more.comesWith !== undefined) {
      const details = { integration: more.comesWith };
      throw refusal("provided_id", "It comes with an integration", details);
    }
    const old = this.find(id);
    return {
      digest: digestOf(data),
      id,
      name,
      version,
      author: more.author ?? "",
      description: more.description ?? "",
      preview: more.preview ?? null,
      replaces: old
        ? {
            version: old.upload.version || null,
            author: old.upload.author ?? "",
            change: this.changeFrom(old, { version, data }),
            fingerprint: old.data,
            isCheckout: old.upload.isCheckout ?? false,
            usedBy: usedBy(id),
          }
        : null,
    };
  }

  /** Puts a package in its place. The caller reloads. */
  public install(message: Record<string, unknown>): MockUpload {
    const data = String(message.data);
    const upload = readUpload(data);
    if (message.digest !== digestOf(data)) {
      throw refusal("changed_upload", "This is not the file");
    }
    if ((this.find(upload.id)?.data ?? null) !== message.replaces) {
      throw refusal("changed_installed", "What is installed has changed");
    }
    this.put({ upload, data });
    return upload;
  }

  /** Puts one there as if it had been copied by hand. */
  public put(added: Package): void {
    const { id } = added.upload;
    this.packages.installed = [...this.without(id), added];
  }

  public remove(folder: string): boolean {
    const id = folder.replaceAll("_", "-");
    if (!this.find(id)) return false;
    this.packages.installed = this.without(id);
    return true;
  }

  /** Which integration brings the Inklet of a package that is installed. */
  public successorOf(folder: string): string | undefined {
    return this.find(folder.replaceAll("_", "-"))?.upload.comesWith;
  }

  public load(): void {
    this.packages.loaded = this.packages.installed;
  }

  public widgets(base: WidgetDefinition): WidgetDefinition[] {
    return this.packages.loaded
      .filter(({ upload }) => upload.failsInPlace === undefined)
      .map(({ upload }) => ({
        ...base,
        id: upload.id,
        name: upload.translatedName ?? upload.name,
        version: upload.version,
        author: upload.author ?? "",
        description: upload.description ?? "",
        preview: upload.preview ?? null,
      }));
  }

  public errors(): WidgetLoadError[] {
    return this.packages.loaded.flatMap(({ upload }) => {
      const { id, failsInPlace: message } = upload;
      const folder = id.replaceAll("-", "_");
      return message === undefined ? [] : [{ folder, message, origin: "user" }];
    });
  }

  private find(id: string): Package | undefined {
    return this.packages.installed.find(({ upload }) => upload.id === id);
  }

  private without(id: string): Package[] {
    return this.packages.installed.filter(({ upload }) => upload.id !== id);
  }

  private changeFrom(
    old: Package,
    { version, data }: { version: string; data: string }
  ): PackageChange {
    if (old.data === data) return "identical";
    if (!old.upload.version) return "unknown";
    const order = compare(version, old.upload.version);
    if (order === 0) return "same";
    return order > 0 ? "newer" : "older";
  }
}
