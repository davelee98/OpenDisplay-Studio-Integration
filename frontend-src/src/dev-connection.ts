type Listener = () => void;

/** The connection of the harness. A test, or somebody in the console, can cut it. */
export class MockConnection {
  private readonly listeners = new Map<string, Set<Listener>>();

  public readonly addEventListener = (
    name: string,
    listener: Listener
  ): void => {
    const listeners = this.listeners.get(name) ?? new Set();
    this.listeners.set(name, listeners.add(listener));
  };

  public readonly removeEventListener = (
    name: string,
    listener: Listener
  ): void => {
    this.listeners.get(name)?.delete(listener);
  };

  public lose(): void {
    this.tell("disconnected");
  }

  public restore(): void {
    this.tell("ready");
  }

  private tell(name: "disconnected" | "ready"): void {
    for (const listener of [...(this.listeners.get(name) ?? [])]) listener();
  }
}
