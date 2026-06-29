import { visitorAPI } from './api';

const intervals = {};

export const pollForGuardActiveQueue = (onUpdate) => {
  const key = 'guard_active_poll';

  const id = setInterval(async () => {
    try {
      const res = await visitorAPI.getGuardActive();
      const active = res.data.data || [];
      onUpdate(active);
    } catch (_) {}
  }, 3000);

  intervals[key] = id;
  return () => {
    clearInterval(id);
    delete intervals[key];
  };
};

export const pollForIncomingVisitors = (onIncoming) => {
  const key = 'incoming_poll';
  let lastSeen = new Set();

  const id = setInterval(async () => {
    try {
      const res = await visitorAPI.getPending();
      const pending = res.data.data || [];
      pending.forEach((v) => {
        if (!lastSeen.has(v._id)) {
          lastSeen.add(v._id);
          onIncoming(v);
        }
      });
      lastSeen.forEach((id) => {
        if (!pending.find((v) => v._id === id)) {
          lastSeen.delete(id);
        }
      });
    } catch (_) {}
  }, 3000);

  intervals[key] = id;
  return () => {
    clearInterval(id);
    delete intervals[key];
  };
};

export const pollForPendingVisitors = (onIncoming) => {
  const key = 'owner_pending_poll';
  let lastSeen = new Set();

  const id = setInterval(async () => {
    try {
      const res = await visitorAPI.getLogs({ status: 'pending', limit: 50 });
      const pending = res.data.data || [];
      pending.forEach((v) => {
        if (!lastSeen.has(v._id)) {
          lastSeen.add(v._id);
          onIncoming(v);
        }
      });
      lastSeen.forEach((id) => {
        if (!pending.find((v) => v._id === id)) {
          lastSeen.delete(id);
        }
      });
    } catch (_) {}
  }, 3000);

  intervals[key] = id;
  return () => {
    clearInterval(id);
    delete intervals[key];
  };
};

export const stopAllPolling = () => {
  Object.values(intervals).forEach(clearInterval);
  Object.keys(intervals).forEach((k) => delete intervals[k]);
};
