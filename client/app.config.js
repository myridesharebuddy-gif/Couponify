try {
  require('dotenv/config');
} catch (error) {
  if (error?.code !== 'MODULE_NOT_FOUND') {
    throw error;
  }
}

module.exports = ({ config }) => ({
  ...config,
  name: 'Couponify',
  slug: 'couponify',
  scheme: 'couponify',
  version: '1.0.0',
  cli: {
    ...(config.cli ?? {}),
    appVersionSource: 'remote',
  },
  icon: './assets/images/couponifylogo.png',
  ios: {
    ...config.ios,
    infoPlist: {
      ...(config.ios?.infoPlist ?? {}),
      ITSAppUsesNonExemptEncryption: false,
    },
    usesNonExemptEncryption: false,
    icon: './assets/images/couponifylogo.png',
    bundleIdentifier: 'com.josephwright.couponify',
    supportsTablet: false,
  },
  android: {
    ...config.android,
    icon: './assets/images/couponifylogo.png',
    // Android crops icons into circles/squircles; the logo sits on the app's emerald background.
    adaptiveIcon: {
      foregroundImage: './assets/images/couponifylogo.png',
      backgroundColor: '#1F5A4E',
    },
    package: 'com.josephwright.couponify',
    permissions: [],
  },
  extra: {
    ...config.extra,
    eas: {
      projectId: '77575332-7a14-48a3-b9b4-466306db0019',
    },
  },
});
