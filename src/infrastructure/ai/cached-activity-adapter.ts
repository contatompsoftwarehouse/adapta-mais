import { createHash } from "node:crypto";
import type { AdaptedActivity } from "@/core/domain/activity";
import type { ActivityAdapter } from "@/core/ports/activity-adapter.port";

interface CacheEntry {
  readonly activity: AdaptedActivity;
  readonly expiresAt: number;
  readonly timer: ReturnType<typeof setTimeout>;
}

export class CachedActivityAdapter implements ActivityAdapter {
  private readonly entries = new Map<string, CacheEntry>();

  constructor(
    private readonly adapter: ActivityAdapter,
    private readonly ttlMs: number,
    private readonly maxEntries: number,
  ) {}

  async adapt(input: Parameters<ActivityAdapter["adapt"]>[0]): Promise<AdaptedActivity> {
    input.signal?.throwIfAborted();
    const key = createHash("sha256")
      .update(input.profile.id)
      .update("\0")
      .update(input.sourceText)
      .digest("hex");
    const cached = this.entries.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      this.entries.delete(key);
      this.entries.set(key, cached);
      return cached.activity;
    }
    const activity = await this.adapter.adapt(input);
    input.signal?.throwIfAborted();
    this.remove(key);
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.remove(oldest);
    }
    const timer = setTimeout(() => this.entries.delete(key), this.ttlMs);
    timer.unref();
    this.entries.set(key, { activity, expiresAt: Date.now() + this.ttlMs, timer });
    return activity;
  }

  private remove(key: string) {
    clearTimeout(this.entries.get(key)?.timer);
    this.entries.delete(key);
  }
}
