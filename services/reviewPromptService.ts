/**
 * SpinShot 360 — Store review prompt
 * Asks for a rating once the operator has delivered a few videos. The OS
 * decides whether the dialog really shows, and caps how often it can.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as StoreReview from 'expo-store-review';

const DELIVERIES_KEY = '@spinshot:review_deliveries';
const LAST_ASKED_KEY = '@spinshot:review_last_asked';
const MIN_DELIVERIES = 5;
const MIN_INTERVAL_MS = 120 * 24 * 60 * 60 * 1000;

/** Call when the operator leaves the share screen (never in kiosk mode). */
export async function recordDeliveryAndMaybeAskReview(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const deliveries = Number(await AsyncStorage.getItem(DELIVERIES_KEY) ?? 0) + 1;
    await AsyncStorage.setItem(DELIVERIES_KEY, String(deliveries));
    if (deliveries < MIN_DELIVERIES) return;

    const lastAsked = Number(await AsyncStorage.getItem(LAST_ASKED_KEY) ?? 0);
    if (Date.now() - lastAsked < MIN_INTERVAL_MS) return;
    if (!(await StoreReview.hasAction())) return;

    await AsyncStorage.setItem(LAST_ASKED_KEY, String(Date.now()));
    await StoreReview.requestReview();
  } catch {
    // A rating prompt must never get in the way of the event.
  }
}
