import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { notificationAPI } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const registerForPushNotifications = async () => {
  if (!Device.isDevice) {
    console.warn('Push notifications require a physical device');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('Push notification permission denied');
    return null;
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync();
    const token = tokenData.data;
    await notificationAPI.registerToken(token);
    return token;
  } catch (_) {
    return null;
  }
};

export const setupNotificationListeners = (onNotificationReceived) => {
  const fgSub = Notifications.addNotificationReceivedListener((notification) => {
    if (onNotificationReceived) {
      onNotificationReceived(notification);
    }
  });

  const tapSub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data;
    if (data?.visitorId && data?.type === 'incoming_visitor') {
      onNotificationReceived?.({
        ...response.notification,
        tapped: true,
      });
    }
  });

  return () => {
    fgSub.remove();
    tapSub.remove();
  };
};

export const removeAllDeliveredNotifications = async () => {
  await Notifications.dismissAllNotificationsAsync();
};
