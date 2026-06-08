import { MinHeap } from "../utils/minHeap.js";

const TYPE_WEIGHTS = {
  placement: 3,
  result: 2,
  event: 1
};

export const normalizeType = (value) => {
  if (!value) return "other";
  return String(value).trim().toLowerCase();
};

export const getTypeWeight = (type) => TYPE_WEIGHTS[normalizeType(type)] || 0;

/**
 * Compare notifications: higher weight wins; tie-break by newer created_at.
 * Returns negative if a is higher priority than b.
 */
export const comparePriority = (a, b) => {
  const weightA = getTypeWeight(a.type);
  const weightB = getTypeWeight(b.type);
  if (weightA !== weightB) {
    return weightB - weightA;
  }
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
};

/**
 * Min-heap compare: root = lowest priority among top N.
 * Heap stores items where smaller compare value = lower priority.
 */
const heapCompare = (a, b) => comparePriority(a, b);

/**
 * Build top-N unread notifications using a bounded min-heap — O(M log N).
 */
export const getTopPriorityNotifications = (notifications, n = 10) => {
  const limit = Math.max(1, n);
  const heap = new MinHeap(heapCompare);

  for (const notification of notifications) {
    if (heap.size() < limit) {
      heap.push(notification);
    } else if (comparePriority(notification, heap.peek()) < 0) {
      heap.replace(notification);
    }
  }

  return heap.toArray().sort(comparePriority);
};
