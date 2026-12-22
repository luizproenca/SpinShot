import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { OnboardingStory } from '../components/feature/OnboardingStory';
import { usePlan } from '../hooks/usePlan';

export default function OnboardingScreen() {
  const router = useRouter();
  const { markOnboardingSeen } = usePlan();

  const handleStart = async () => {
    if (Platform.OS !== 'web') {
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
    }
    await markOnboardingSeen();
    router.replace('/(auth)/login');
  };

  return <OnboardingStory onFinish={handleStart} />;
}
