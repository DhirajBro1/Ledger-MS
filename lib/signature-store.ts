import AsyncStorage from "@react-native-async-storage/async-storage";

const signatureKey = (userId: string) => `ledger.signature.v1.${userId}`;

export const getLocalSignature = async (
  userId: string,
): Promise<string | null> => {
  return AsyncStorage.getItem(signatureKey(userId));
};

export const saveLocalSignature = async (
  userId: string,
  signature: string,
): Promise<void> => {
  await AsyncStorage.setItem(signatureKey(userId), signature);
};

export const removeLocalSignature = async (userId: string): Promise<void> => {
  await AsyncStorage.removeItem(signatureKey(userId));
};

const signatureEndpoint = (apiBaseUrl: string) =>
  `${apiBaseUrl.replace(/\/$/, "")}/api/auth/signature`;

const authorizationHeaders = (token: string) => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
});

export const fetchRemoteSignature = async (
  apiBaseUrl: string,
  token: string,
): Promise<string | null> => {
  const response = await fetch(signatureEndpoint(apiBaseUrl), {
    headers: authorizationHeaders(token),
  });

  if (!response.ok) {
    throw new Error(`Could not load signature (HTTP ${response.status})`);
  }

  const data: { signature: string | null } = await response.json();
  return data.signature;
};

export const saveRemoteSignature = async (
  apiBaseUrl: string,
  token: string,
  signature: string,
): Promise<void> => {
  const response = await fetch(signatureEndpoint(apiBaseUrl), {
    method: "PUT",
    headers: authorizationHeaders(token),
    body: JSON.stringify({ signature }),
  });

  if (!response.ok) {
    throw new Error(`Could not sync signature (HTTP ${response.status})`);
  }
};

export const removeRemoteSignature = async (
  apiBaseUrl: string,
  token: string,
): Promise<void> => {
  const response = await fetch(signatureEndpoint(apiBaseUrl), {
    method: "DELETE",
    headers: authorizationHeaders(token),
  });

  if (!response.ok) {
    throw new Error(`Could not remove saved signature (HTTP ${response.status})`);
  }
};
