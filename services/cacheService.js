/**
 * Redis-backed cache with in-memory fallback for local development.
 * Caches unread counts and paginated notification lists per user.
 */

const memoryStore = new Map();
let redisClient = null;
let redisAvailable = false;

const DEFAULT_TTL_SECONDS = 60;

const cacheKey = {
  unreadCount: (userId) => `notif:unread:${userId}`,
  list: (userId, queryHash) => `notif:list:${userId}:${queryHash}`
};

const hashQuery = (query) => {
  return Buffer.from(JSON.stringify(query)).toString("base64url");
};

export const initCache = async () => {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    console.log("REDIS_URL not set — using in-memory cache");
    return;
  }

  try {
    const { default: Redis } = await import("ioredis");
    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      lazyConnect: true
    });
    await redisClient.connect();
    redisAvailable = true;
    console.log("Redis cache connected");
  } catch (error) {
    console.warn("Redis unavailable, falling back to in-memory cache:", error.message);
    redisClient = null;
    redisAvailable = false;
  }
};

const memoryGet = (key) => {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt && Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
};

const memorySet = (key, value, ttlSeconds = DEFAULT_TTL_SECONDS) => {
  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000
  });
};

const memoryDel = (pattern) => {
  if (!pattern.includes("*")) {
    memoryStore.delete(pattern);
    return;
  }
  const prefix = pattern.replace("*", "");
  for (const key of memoryStore.keys()) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }
};

export const getCachedUnreadCount = async (userId) => {
  const key = cacheKey.unreadCount(userId);
  if (redisAvailable) {
    const val = await redisClient.get(key);
    return val !== null ? parseInt(val, 10) : null;
  }
  const val = memoryGet(key);
  return val !== null ? parseInt(val, 10) : null;
};

export const setCachedUnreadCount = async (userId, count) => {
  const key = cacheKey.unreadCount(userId);
  if (redisAvailable) {
    await redisClient.setex(key, DEFAULT_TTL_SECONDS, String(count));
  } else {
    memorySet(key, String(count));
  }
};

export const invalidateUserCache = async (userId) => {
  if (redisAvailable) {
    const keys = await redisClient.keys(`notif:*:${userId}*`);
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
    await redisClient.del(cacheKey.unreadCount(userId));
  } else {
    memoryDel(`notif:unread:${userId}`);
    memoryDel(`notif:list:${userId}*`);
  }
};

export const getCachedList = async (userId, query) => {
  const key = cacheKey.list(userId, hashQuery(query));
  if (redisAvailable) {
    const val = await redisClient.get(key);
    return val ? JSON.parse(val) : null;
  }
  const val = memoryGet(key);
  return val ? JSON.parse(val) : null;
};

export const setCachedList = async (userId, query, data) => {
  const key = cacheKey.list(userId, hashQuery(query));
  const serialized = JSON.stringify(data);
  if (redisAvailable) {
    await redisClient.setex(key, DEFAULT_TTL_SECONDS, serialized);
  } else {
    memorySet(key, serialized);
  }
};
