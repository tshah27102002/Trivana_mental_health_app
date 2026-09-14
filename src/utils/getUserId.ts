/**
 * Central helper to resolve the current user's ID from AsyncStorage.
 *
 * AuthContext persists user data under the 'user' key as a JSON object
 * with an `id` field. Many services previously used `getItem('userId')`
 * which was never set — this helper fixes that.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function getUserId(): Promise<string | null> {
  try {
    // 1. Primary: AuthContext stores user object under 'user' key
    const userStr = await AsyncStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      const id = user.id || user._id;
      if (id) return id;
    }

    // 2. Fallback: legacy keys (in case any code sets these directly)
    const legacyId =
      (await AsyncStorage.getItem('userId')) ||
      (await AsyncStorage.getItem('user_id'));
    return legacyId || null;
  } catch {
    return null;
  }
}
