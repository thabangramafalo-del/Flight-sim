const config = {
  appId: 'com.a320.sim',
  appName: 'A320-200 Flight Simulator',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#090d12',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#090d12',
      showSpinner: false,
    },
  },
};

export default config;
