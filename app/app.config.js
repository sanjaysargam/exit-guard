// Extends app.json with push setup that only exists on machines configured for it:
// - google-services.json (Firebase, required for FCM push on Android), kept out of git
// - EAS_PROJECT_ID, needed for Expo push tokens (or set expo.extra.eas.projectId in app.json)
const fs = require('node:fs')

module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json'
  const projectId = process.env.EAS_PROJECT_ID ?? config.extra?.eas?.projectId

  return {
    ...config,
    android: {
      ...config.android,
      ...(fs.existsSync(googleServicesFile) ? { googleServicesFile } : {}),
    },
    extra: {
      ...config.extra,
      eas: { ...config.extra?.eas, ...(projectId ? { projectId } : {}) },
    },
  }
}
