import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.abomalek.accounting',
  appName: 'المحاسب المحترف',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
