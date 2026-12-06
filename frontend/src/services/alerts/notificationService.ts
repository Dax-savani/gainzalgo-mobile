/**
 * Local notifications are optional and require `expo-notifications` plus
 * a compatible Expo development build for reliable device delivery.
 * This demo keeps a no-op adapter so Expo Go chart/Replay testing is not broken.
 */
export async function requestNotificationPermission(): Promise<{
  granted: boolean;
  message: string;
}> {
  return {
    granted: false,
    message:
      'Local notifications are not enabled in this build. Install expo-notifications in a development build to enable them.',
  };
}

export async function notifyDemoAlert(_options: {
  title: string;
  body: string;
}): Promise<{ sent: boolean; message: string }> {
  return {
    sent: false,
    message: 'Local notifications unavailable in this Expo configuration.',
  };
}
