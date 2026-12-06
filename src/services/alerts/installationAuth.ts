import * as SecureStore from 'expo-secure-store';

const INSTALLATION_ID_KEY = 'gainzalgo.email.installationId';
const INSTALLATION_TOKEN_KEY = 'gainzalgo.email.installationToken';

export interface InstallationCredentials {
  installationId: string;
  token: string;
}

export async function readInstallationCredentials(): Promise<InstallationCredentials | null> {
  try {
    const installationId = await SecureStore.getItemAsync(INSTALLATION_ID_KEY);
    const token = await SecureStore.getItemAsync(INSTALLATION_TOKEN_KEY);
    if (!installationId || !token) {
      return null;
    }
    return { installationId, token };
  } catch {
    return null;
  }
}

export async function saveInstallationCredentials(
  credentials: InstallationCredentials,
): Promise<void> {
  await SecureStore.setItemAsync(INSTALLATION_ID_KEY, credentials.installationId);
  await SecureStore.setItemAsync(INSTALLATION_TOKEN_KEY, credentials.token);
}

export async function clearInstallationCredentials(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(INSTALLATION_ID_KEY);
    await SecureStore.deleteItemAsync(INSTALLATION_TOKEN_KEY);
  } catch {
    // Ignore SecureStore delete failures on unsupported platforms.
  }
}
