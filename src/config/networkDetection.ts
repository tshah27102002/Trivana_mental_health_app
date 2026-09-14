// Network detection — disabled for production.
// Always returns 'PRODUCTION' to use the deployed Vercel backend.

export const NETWORK_IPS = {
  EMULATOR: '10.0.2.2',
  HOME: '192.168.1.83',
  LIBRARY: '10.154.56.12',
  HOTSPOT: '172.20.10.2',
  LOCAL: 'localhost'
};

export const detectNetworkIP = async (): Promise<string> => {
  return 'PRODUCTION';
};

export const testConnectivity = async (_ip: string, _port: number = 8080): Promise<boolean> => {
  return false;
};

export const getSmartBackendIP = async (): Promise<string> => {
  return 'PRODUCTION';
};
