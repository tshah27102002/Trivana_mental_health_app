/**
 * Time Window Service
 * Provides date range filtering utilities for 7-day sliding window implementation
 * Ensures VANA only uses recent, relevant data for context
 */

export class TimeWindowService {
  /**
   * Get timestamp for N days ago from now
   */
  static getDaysAgo(days: number): number {
    const now = Date.now();
    return now - (days * 24 * 60 * 60 * 1000);
  }

  /**
   * Get timestamp for start of today
   */
  static getStartOfToday(): number {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now.getTime();
  }

  /**
   * Get timestamp for end of today
   */
  static getEndOfToday(): number {
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    return now.getTime();
  }

  /**
   * Check if timestamp is within last N days
   */
  static isWithinDays(timestamp: number, days: number): boolean {
    const cutoff = this.getDaysAgo(days);
    return timestamp >= cutoff;
  }

  /**
   * Filter array of items by timestamp within last N days
   */
  static filterByDays<T extends { timestamp?: number; createdAt?: number; date?: string; completedAt?: string }>(
    items: T[],
    days: number
  ): T[] {
    const cutoff = this.getDaysAgo(days);

    return items.filter(item => {
      // Try different timestamp field names
      const itemTimestamp =
        item.timestamp ||
        item.createdAt ||
        (item.completedAt ? new Date(item.completedAt).getTime() : undefined) ||
        (item.date ? this.parseDateString(item.date) : undefined);

      return itemTimestamp !== undefined && itemTimestamp >= cutoff;
    });
  }

  /**
   * Parse various date string formats to timestamp
   */
  static parseDateString(dateStr: string): number {
    // Try ISO format first
    const iso = Date.parse(dateStr);
    if (!isNaN(iso)) return iso;

    // Try YYYYMMDD format
    if (dateStr.length === 8 && /^\d{8}$/.test(dateStr)) {
      const year = parseInt(dateStr.substring(0, 4));
      const month = parseInt(dateStr.substring(4, 6)) - 1;
      const day = parseInt(dateStr.substring(6, 8));
      return new Date(year, month, day).getTime();
    }

    // Fallback
    return Date.now();
  }

  /**
   * Get date range for last N days
   */
  static getDateRange(days: number): { start: number; end: number } {
    return {
      start: this.getDaysAgo(days),
      end: Date.now()
    };
  }

  /**
   * Group items by day
   */
  static groupByDay<T extends { timestamp?: number; createdAt?: number; date?: string }>(
    items: T[]
  ): Map<string, T[]> {
    const grouped = new Map<string, T[]>();

    items.forEach(item => {
      const itemTimestamp =
        item.timestamp ||
        item.createdAt ||
        (item.date ? this.parseDateString(item.date) : undefined);

      if (itemTimestamp) {
        const date = new Date(itemTimestamp);
        const dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD

        if (!grouped.has(dateKey)) {
          grouped.set(dateKey, []);
        }
        grouped.get(dateKey)!.push(item);
      }
    });

    return grouped;
  }

  /**
   * Get human-readable time ago string
   */
  static getTimeAgo(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;

    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    return 'Just now';
  }

  /**
   * Calculate recency weight (1.0 = today, 0.3 = 7 days ago)
   */
  static getRecencyWeight(timestamp: number, maxDays: number = 7): number {
    const age = Date.now() - timestamp;
    const ageDays = age / (24 * 60 * 60 * 1000);

    if (ageDays <= 0) return 1.0;
    if (ageDays >= maxDays) return 0.3;

    // Linear decay from 1.0 to 0.3 over maxDays
    return 1.0 - (ageDays / maxDays) * 0.7;
  }

  /**
   * Sort items by recency (newest first)
   */
  static sortByRecency<T extends { timestamp?: number; createdAt?: number; date?: string }>(
    items: T[]
  ): T[] {
    return items.sort((a, b) => {
      const aTime = a.timestamp || a.createdAt || (a.date ? this.parseDateString(a.date) : 0);
      const bTime = b.timestamp || b.createdAt || (b.date ? this.parseDateString(b.date) : 0);
      return bTime - aTime; // Newest first
    });
  }

  /**
   * Limit items to max count, keeping most recent
   */
  static limitToRecent<T extends { timestamp?: number; createdAt?: number; date?: string }>(
    items: T[],
    maxCount: number
  ): T[] {
    const sorted = this.sortByRecency(items);
    return sorted.slice(0, maxCount);
  }
}

export default TimeWindowService;
