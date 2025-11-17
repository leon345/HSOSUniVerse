import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'de.leonseeger.UniVerse',
  appName: 'UniConnect',
  webDir: 'www',
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ["github.com"]
    },
    ios: {
      minVersion: '15.5'
    }
  }
};

export default config;
