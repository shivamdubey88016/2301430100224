/**
 * In-process event queue with retry backoff and dead-letter handling.
 * Simulates Kafka/RabbitMQ for the MERN prototype.
 */

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

const pendingQueue = [];
const retryQueue = [];
const deadLetterQueue = [];

const handlers = new Map();
let processing = false;

const backoff = (attempt) => BASE_DELAY_MS * Math.pow(2, attempt);

export const registerHandler = (eventType, handler) => {
  handlers.set(eventType, handler);
};

export const publishEvent = (event) => {
  pendingQueue.push({
    ...event,
    attempts: 0,
    enqueuedAt: new Date().toISOString()
  });
  scheduleProcessing();
};

export const publishEvents = (events) => {
  events.forEach((event) => publishEvent(event));
};

const scheduleProcessing = () => {
  if (processing) return;
  processing = true;
  setImmediate(processQueue);
};

const processQueue = async () => {
  while (pendingQueue.length > 0 || retryQueue.length > 0) {
    const now = Date.now();
    const readyRetries = [];
    const waitingRetries = [];

    for (const item of retryQueue) {
      if (item.retryAt <= now) {
        readyRetries.push(item);
      } else {
        waitingRetries.push(item);
      }
    }
    retryQueue.length = 0;
    retryQueue.push(...waitingRetries);

    const batch = [...readyRetries, ...pendingQueue.splice(0, 50)];
    if (batch.length === 0) {
      const nextRetry = retryQueue.reduce(
        (min, item) => Math.min(min, item.retryAt),
        Infinity
      );
      if (nextRetry !== Infinity) {
        await new Promise((resolve) =>
          setTimeout(resolve, Math.min(nextRetry - now, 5000))
        );
        continue;
      }
      break;
    }

    await Promise.all(batch.map(processEvent));
  }
  processing = false;
};

const processEvent = async (event) => {
  const handler = handlers.get(event.type);
  if (!handler) return;

  try {
    await handler(event);
  } catch (error) {
    const isTransient =
      error.name === "TransientError" ||
      error.code === "ECONNRESET" ||
      error.code === "ETIMEDOUT";

    if (isTransient && event.attempts < MAX_RETRIES) {
      event.attempts += 1;
      event.lastError = error.message;
      event.retryAt = Date.now() + backoff(event.attempts);
      retryQueue.push(event);
    } else {
      deadLetterQueue.push({
        ...event,
        failedAt: new Date().toISOString(),
        error: error.message
      });
      console.error(`Event moved to DLQ: ${event.type}`, error.message);
    }
  }
};

export const getDeadLetterQueue = () => [...deadLetterQueue];
export const getQueueStats = () => ({
  pending: pendingQueue.length,
  retry: retryQueue.length,
  deadLetter: deadLetterQueue.length
});
