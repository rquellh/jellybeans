import type { CapacitorConfig } from '@capacitor/cli';

/** The iOS app: the built website in a full-screen web view, with its files inside the app. */
const config: CapacitorConfig = {
  appId: 'com.ryanquellhorst.jellybeans', // for good, once the app is in the App Store
  appName: 'Jellybeans',
  webDir: 'dist',
  backgroundColor: '#f6b7cd', // the page's own pink, so that nothing white shows before it has loaded
  ios: {
    contentInset: 'never', // the page keeps clear of the notch and the home bar by itself
    scrollEnabled: false,
  },
};

export default config;
