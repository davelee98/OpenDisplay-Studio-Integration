import { LiveWatch, type WatchHost } from "./live-watch";
import * as api from "./studio-api";
import type { DisplaysNews, ScheduledDisplay } from "./types";

/** Knows the displays and what they show by themselves, as long as its element is shown. */
export class DisplayWatch extends LiveWatch<DisplaysNews> {
  public constructor(host: WatchHost) {
    super(host, api.subscribeDisplays);
  }

  public find(deviceId?: string | null): ScheduledDisplay | undefined {
    return this.news?.displays.find((display) => display.deviceId === deviceId);
  }
}
