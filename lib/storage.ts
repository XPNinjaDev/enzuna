import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_KEY = '@personal_crm/onboarding_complete';
const WALKTHROUGH_STATUS_KEY = '@personal_crm/first_run_walkthrough_status';
const WALKTHROUGH_PEOPLE_HINT_KEY = '@personal_crm/first_run_walkthrough_people_hint_seen';
const WALKTHROUGH_CONTACT_KEY = '@personal_crm/first_run_walkthrough_contact_id';

export type WalkthroughStatus = 'inactive' | 'pending' | 'completed' | 'skipped';

export type WalkthroughState = {
  status: WalkthroughStatus;
  peopleHintSeen: boolean;
  contactId: string | null;
};

export async function isOnboardingComplete(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ONBOARDING_KEY);
  return value === 'true';
}

export async function setOnboardingComplete(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
}

export async function getWalkthroughState(): Promise<WalkthroughState> {
  const [status, peopleHintSeen, contactId] = await AsyncStorage.multiGet([
    WALKTHROUGH_STATUS_KEY,
    WALKTHROUGH_PEOPLE_HINT_KEY,
    WALKTHROUGH_CONTACT_KEY,
  ]);
  const storedStatus = status[1];
  return {
    status:
      storedStatus === 'pending' || storedStatus === 'completed' || storedStatus === 'skipped'
        ? storedStatus
        : 'inactive',
    peopleHintSeen: peopleHintSeen[1] === 'true',
    contactId: contactId[1],
  };
}

export async function startWalkthrough(): Promise<void> {
  await AsyncStorage.multiSet([
    [WALKTHROUGH_STATUS_KEY, 'pending'],
    [WALKTHROUGH_PEOPLE_HINT_KEY, 'false'],
  ]);
  await AsyncStorage.removeItem(WALKTHROUGH_CONTACT_KEY);
}

export async function selectWalkthroughContact(contactId: string): Promise<void> {
  await AsyncStorage.multiSet([
    [WALKTHROUGH_PEOPLE_HINT_KEY, 'true'],
    [WALKTHROUGH_CONTACT_KEY, contactId],
  ]);
}

export async function completeWalkthrough(): Promise<void> {
  await AsyncStorage.setItem(WALKTHROUGH_STATUS_KEY, 'completed');
}

export async function skipWalkthrough(): Promise<void> {
  await AsyncStorage.setItem(WALKTHROUGH_STATUS_KEY, 'skipped');
}

export async function resetOnboarding(): Promise<void> {
  await AsyncStorage.multiRemove([
    ONBOARDING_KEY,
    WALKTHROUGH_STATUS_KEY,
    WALKTHROUGH_PEOPLE_HINT_KEY,
    WALKTHROUGH_CONTACT_KEY,
  ]);
}
