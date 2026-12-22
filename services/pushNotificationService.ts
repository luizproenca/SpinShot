import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { getSupabaseClient } from '@/template';
import AsyncStorage from '@react-native-async-storage/async-storage';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const supabase = getSupabaseClient();

/**
 * Requests notification permission and registers this device's Expo push
 * token against the logged-in user. Safe to call repeatedly (e.g. on every
 * app start / login) — it's a plain upsert keyed by token.
 *
 * No-ops on web and on physical-device-less environments (simulators don't
 * support real push tokens).
 */
export async function registerForPushNotifications(userId: string): Promise<void> {
  try {
    if (Platform.OS === 'web') return;
    if (!Device.isDevice) return;

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[push] permission not granted, skipping token registration');
      return;
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      console.warn('[push] missing eas.projectId, cannot get Expo push token');
      return;
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenResponse.data;

    // Same key LanguageContext uses, so the server sends the reminder in the
    // language the host chose in the app.
    const language = (await AsyncStorage.getItem('@spinshot:language')) ?? 'pt';
    const reminders = await getPostEventRemindersEnabled(userId);

    const { error } = await supabase
      .from('push_tokens')
      .upsert(
        {
          user_id: userId,
          token,
          platform: Platform.OS,
          language,
          post_event_reminders: reminders,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'token' },
      );

    if (error) {
      console.warn('[push] failed to save push token:', error.message);
    } else {
      console.log('[push] token registered');
    }
  } catch (err) {
    console.warn('[push] registration failed:', err);
  }
}

/** Whether this user wants the post-event reminder. Defaults to on. */
export async function getPostEventRemindersEnabled(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('push_tokens')
    .select('post_event_reminders')
    .eq('user_id', userId)
    .limit(1);
  if (error || !data || data.length === 0) return true;
  return data[0].post_event_reminders !== false;
}

/** Turns the post-event reminder on or off for all of this user's devices. */
export async function setPostEventRemindersEnabled(userId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase
    .from('push_tokens')
    .update({ post_event_reminders: enabled })
    .eq('user_id', userId);
  if (error) console.warn('[push] failed to update reminder preference:', error.message);
}

/** Removes this device's push token on logout, e.g. to stop notifications meant for the previous account. */
export async function unregisterCurrentDevicePushToken(): Promise<void> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice) return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) return;

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    await supabase.from('push_tokens').delete().eq('token', tokenResponse.data);
  } catch {
    // best-effort cleanup, never block logout on this
  }
}
