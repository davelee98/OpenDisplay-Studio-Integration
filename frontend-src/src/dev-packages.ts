import { MockUploads, type UploadedPackages } from "./dev-package-uploads";
import type { HomeAssistant, WidgetsNews } from "./types";

type Tell = (news: WidgetsNews) => void;
export type MockPackage =
  | "hello"
  | "broken"
  | "rooms"
  | "notice"
  | "notice-2"
  /** An integration with one Inklet that works and one that does not. */
  | "acme";

/** What a page tells the others about its reload. */
interface Reload {
  packages: MockPackage[];
  uploads: UploadedPackages;
  revision: string;
}

/**
 * Packages an e2e test "installs" in the user folder; a reload picks them up. All pages of a
 * browser share the reloads, as the windows of one Home Assistant do.
 */
export class MockPackages {
  public readonly uploads = new MockUploads();
  private readonly listeners = new Set<Tell>();
  private readonly pages = new BroadcastChannel("dev-packages");
  private installed = new Set<MockPackage>();
  private loaded = new Set<MockPackage>();
  private revisionNow = "at the start";
  private readonly onReload: () => void;

  constructor(onReload: () => void) {
    this.onReload = onReload;
    this.pages.addEventListener("message", ({ data }) => {
      const { packages, uploads, revision } = data as Reload;
      this.installed = new Set(packages);
      this.uploads.packages = uploads;
      this.take(revision);
    });
  }

  public readonly subscribe: HomeAssistant["connection"]["subscribeMessage"] =
    async (callback) => {
      const tell = callback as Tell;
      this.listeners.add(tell);
      tell({ widgetsRevision: this.revisionNow });
      return async () => {
        this.listeners.delete(tell);
      };
    };

  public get revision(): string {
    return this.revisionNow;
  }

  public has(name: MockPackage): boolean {
    return this.loaded.has(name);
  }

  public install(name: MockPackage): void {
    this.installed.add(name);
  }

  public uninstall(name: MockPackage): void {
    this.installed.delete(name);
  }

  /** Takes away one of the user, by its folder. The caller reloads. */
  public remove(folder: string): void {
    const name =
      this.has("hello") && folder === "hello_world" ? "hello" : folder;
    if (!this.uploads.remove(folder)) {
      this.installed.delete(name as MockPackage);
    }
  }

  public listening(): number {
    return this.listeners.size;
  }

  public reload(): void {
    const revision = String(performance.timeOrigin + performance.now());
    this.uploads.load();
    const reload: Reload = {
      packages: [...this.installed],
      uploads: this.uploads.packages,
      revision,
    };
    this.pages.postMessage(reload);
    this.take(revision);
  }

  private take(revision: string): void {
    this.loaded = new Set(this.installed);
    this.revisionNow = revision;
    this.onReload();
    for (const tell of this.listeners) tell({ widgetsRevision: revision });
  }
}
