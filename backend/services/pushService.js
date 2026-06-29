const { getFirebaseApp } = require('../config/firebase');

const sendPush = async ({ token, title, body, image, data }) => {
  const firebase = getFirebaseApp();
  if (!firebase || !token) return null;

  const message = {
    token,
    notification: {
      title,
      body,
      ...(image ? { image } : {}),
    },
    android: {
      notification: {
        ...(image ? { image } : {}),
        clickAction: 'VISITOR_ACTION',
      },
      priority: 'high',
    },
    data: {
      ...(data || {}),
      click_action: 'VISITOR_ACTION',
    },
  };

  try {
    const response = await firebase.messaging().send(message);
    return response;
  } catch (err) {
    console.error('Push send failed:', err.message);
    if (
      err.code === 'messaging/invalid-registration-token' ||
      err.code === 'messaging/registration-token-not-registered'
    ) {
      return 'INVALID_TOKEN';
    }
    return null;
  }
};

const sendPushToUsers = async (users, payload) => {
  const results = [];
  for (const user of users) {
    if (!user.pushToken) continue;
    const res = await sendPush({ token: user.pushToken, ...payload });
    if (res === 'INVALID_TOKEN') {
      user.pushToken = null;
      await user.save({ validateBeforeSave: false });
    }
    results.push(res);
  }
  return results;
};

module.exports = { sendPush, sendPushToUsers };
