export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  minIntervalMs?: number;
}

export class RateLimiter {
  private static instance: RateLimiter;
  private limits: Record<string, RateLimitConfig> = {
    guess: { maxRequests: 3, windowMs: 1000, minIntervalMs: 250 },
    create_room: { maxRequests: 5, windowMs: 60000, minIntervalMs: 500 },
    join_room: { maxRequests: 10, windowMs: 60000, minIntervalMs: 300 },
    chat: { maxRequests: 5, windowMs: 10000, minIntervalMs: 500 },
    social: { maxRequests: 8, windowMs: 5000, minIntervalMs: 250 },
    // Separate from 'social' so a lobby change right before starting never blocks the start.
    start_game: { maxRequests: 8, windowMs: 5000, minIntervalMs: 250 },
    notes: { maxRequests: 30, windowMs: 5000 },
    selection: { maxRequests: 10, windowMs: 5000 },
  };

  // Map of `${action}:${key}` to timestamp array
  private timestamps: Map<string, number[]> = new Map();

  private constructor() {
    // Periyodik temizlik (her 60 saniyede bir eski kayıtları sil)
    const cleanupTimer = setInterval(() => this.cleanup(), 60000);
    cleanupTimer.unref();
  }

  public static getInstance(): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter();
    }
    return RateLimiter.instance;
  }

  /**
   * İstek sınırını kontrol et
   */
  public checkLimit(key: string, action: 'guess' | 'create_room' | 'join_room' | 'chat' | 'social' | 'start_game' | 'notes' | 'selection'): {
    allowed: boolean;
    retryAfterMs?: number;
    error?: string;
  } {
    const config = this.limits[action];
    if (!config) return { allowed: true };

    const now = Date.now();
    const mapKey = `${action}:${key}`;
    const userTimestamps = this.timestamps.get(mapKey) || [];

    // Pencere dışındaki eski kayıtları filtrele
    const validTimestamps = userTimestamps.filter((ts) => now - ts < config.windowMs);

    // Minimum aralık kontrolü (örn: 250ms)
    if (config.minIntervalMs && validTimestamps.length > 0) {
      const lastTimestamp = validTimestamps[validTimestamps.length - 1];
      const timeSinceLast = now - lastTimestamp;
      if (timeSinceLast < config.minIntervalMs) {
        return {
          allowed: false,
          retryAfterMs: config.minIntervalMs - timeSinceLast,
          error: 'Çok hızlı istek gönderiyorsunuz. Lütfen biraz bekleyin.',
        };
      }
    }

    // Maksimum istek sayısı kontrolü
    if (validTimestamps.length >= config.maxRequests) {
      const oldestTimestamp = validTimestamps[0];
      const retryAfterMs = config.windowMs - (now - oldestTimestamp);
      return {
        allowed: false,
        retryAfterMs: Math.max(0, retryAfterMs),
        error: 'İstek sınırını aştınız. Lütfen birkaç saniye sonra tekrar deneyin.',
      };
    }

    // İsteği kaydet
    validTimestamps.push(now);
    this.timestamps.set(mapKey, validTimestamps);
    return { allowed: true };
  }

  /**
   * Testler ve sıfırlama için
   */
  public reset(key?: string) {
    if (key) {
      for (const k of this.timestamps.keys()) {
        if (k.endsWith(`:${key}`)) {
          this.timestamps.delete(k);
        }
      }
    } else {
      this.timestamps.clear();
    }
  }

  private cleanup() {
    const now = Date.now();
    for (const [mapKey, timestamps] of this.timestamps.entries()) {
      const valid = timestamps.filter((ts) => now - ts < 60000);
      if (valid.length === 0) {
        this.timestamps.delete(mapKey);
      } else {
        this.timestamps.set(mapKey, valid);
      }
    }
  }
}
