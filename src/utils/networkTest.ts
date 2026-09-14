import { Platform } from 'react-native';

// Simple network test utility for debugging
export const testBasicConnectivity = async () => {
  console.log('🧪 Testing basic network connectivity...');
  console.log(`📱 Platform: ${Platform.OS}, Version: ${Platform.Version}`);

  const urls = [
    'https://google.com',                  // Simple HTTPS test
    'https://api.github.com',              // Another HTTPS test
    'http://httpbin.org/get',              // HTTP test
    'http://10.0.2.2:8080/api/health',     // Android emulator -> host loopback
    'http://192.168.1.147:8080/api/health', // Home WiFi IP
    'http://172.20.10.2:8080/api/health',  // Mobile Hotspot
    'http://127.0.0.1:8080/api/health',    // Localhost explicit
  ];

  for (const url of urls) {
    try {
      console.log(`🔍 Testing: ${url}`);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // Longer timeout

      const startTime = Date.now();
      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;
      console.log(`✅ ${url} - Status: ${response.status} (${duration}ms)`);

      if (url.includes('httpbin')) {
        console.log(`📊 Response headers:`, Object.fromEntries(response.headers.entries()));
      }

    } catch (error) {
      console.log(`❌ ${url} - Error: ${error.message}`);
      console.log(`📋 Error details:`, {
        name: error.name,
        stack: error.stack?.slice(0, 200),
      });
    }
  }
};

// Alternative test using XMLHttpRequest
export const testWithXHR = async (url: string): Promise<boolean> => {
  return new Promise((resolve) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.timeout = 5000;

      xhr.onload = () => {
        console.log(`✅ XHR ${url} - Status: ${xhr.status}`);
        resolve(true);
      };

      xhr.onerror = (error) => {
        console.log(`❌ XHR ${url} - Error:`, error);
        resolve(false);
      };

      xhr.ontimeout = () => {
        console.log(`⏰ XHR ${url} - Timeout`);
        resolve(false);
      };

      xhr.open('GET', url);
      xhr.send();
    } catch (error) {
      console.log(`💥 XHR ${url} - Exception:`, error.message);
      resolve(false);
    }
  });
};

// Test function to call from anywhere in the app
export const runNetworkDiagnostics = () => {
  console.log('🚀 Starting network diagnostics...');
  testBasicConnectivity().catch(console.error);

  // Also test with XHR
  console.log('🔄 Testing with XMLHttpRequest...');
  testWithXHR('https://google.com').catch(console.error);
  testWithXHR('http://10.0.2.2:8080/api/health').catch(console.error);
};