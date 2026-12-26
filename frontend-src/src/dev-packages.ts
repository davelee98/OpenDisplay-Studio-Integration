import type { HomeAssistant, WidgetsNews } from "./types";

type Tell = (news: WidgetsNews) => void;
export type MockPackage = "hello" | "broken" | "rooms" | "notice" | "notice-2";

/** What a page tells the others about its reload. */
interface Reload {
  packages: MockPackage[];
  revision: string;
}

/**
 * Packages an e2e test "installs" in the user folder; a reload picks them up. All pages of a
 * browser share the reloads, as the windows of one Home Assistant do.
 */
export class MockPackages {
  private readonly listeners = new Set<Tell>();
  private readonly pages = new BroadcastChannel("dev-packages");
  private installed = new Set<MockPackage>();
  private loaded = new Set<MockPackage>();
  private revisionNow = "at the start";
  private readonly onReload: () => void;

  constructor(onReload: () => void) {
    this.onReload = onReload;
    this.pages.addEventListener("message", ({ data }) => {
      const { packages, revision } = data as Reload;
      this.installed = new Set(packages);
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

  public listening(): number {
    return this.listeners.size;
  }

  public reload(): void {
    const revision = String(performance.timeOrigin + performance.now());
    const reload: Reload = { packages: [...this.installed], revision };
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
