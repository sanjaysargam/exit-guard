// Pins the CMake version used for native builds by setting `android.cmakeVersion`
// in android/gradle.properties (read by Expo's root project plugin).
//
// Why: CMake 3.22.1 bundles ninja 1.10.2, which fails on Windows paths over 260 chars
// (react-native-nitro-modules object paths hit 261 in this repo). CMake 4.x bundles
// ninja >= 1.12, which supports long paths when Windows LongPathsEnabled=1.
const { withGradleProperties } = require('expo/config-plugins')

module.exports = function withCmakeVersion(config, { version } = {}) {
  if (!version) return config
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === 'property' && item.key === 'android.cmakeVersion'))
    cfg.modResults.push({ key: 'android.cmakeVersion', type: 'property', value: version })
    return cfg
  })
}
