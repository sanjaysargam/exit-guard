// Signs Android release builds with the project's own keystore instead of the debug key.
//
// Reads app/keystore.properties (git-ignored):
//   storeFile=exit-guard-release.jks   (path relative to app/)
//   storePassword=...
//   keyAlias=...
//   keyPassword=...
// Without that file, release builds fall back to the debug key so other machines can still build.
//
// Also limits native builds to the given ABIs (arm64-v8a covers Seeker and modern phones,
// x86_64 the emulator), which shrinks the APK and the build time, and gives Gradle enough
// memory for R8.
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins')

const MARKER = '// exit-guard: release signing'

const PROPS_LOADER = `${MARKER}
def releaseKeystorePropsFile = rootProject.file('../keystore.properties')
def releaseKeystoreProps = new Properties()
if (releaseKeystorePropsFile.exists()) {
    releaseKeystorePropsFile.withInputStream { releaseKeystoreProps.load(it) }
}
`

const RELEASE_SIGNING_CONFIG = `
        release {
            if (releaseKeystorePropsFile.exists()) {
                storeFile rootProject.file('../' + releaseKeystoreProps['storeFile'])
                storePassword releaseKeystoreProps['storePassword']
                keyAlias releaseKeystoreProps['keyAlias']
                keyPassword releaseKeystoreProps['keyPassword']
            }
        }`

function withReleaseSigningGradle(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents
    if (src.includes(MARKER)) return cfg

    // 1. Load keystore.properties before the android {} block.
    src = src.replace(/^android \{/m, `${PROPS_LOADER}\nandroid {`)

    // 2. Add a release signing config next to the debug one.
    src = src.replace(/(signingConfigs \{\s*\n\s*debug \{[\s\S]*?\n\s*\})/, `$1${RELEASE_SIGNING_CONFIG}`)

    // 3. Use it for the release build type (the template points release at the debug key).
    // Anchored on buildTypes so it skips the release signing config added in step 2.
    src = src.replace(
      /(buildTypes \{[\s\S]*?\n\s*release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
      `$1signingConfig releaseKeystorePropsFile.exists() ? signingConfigs.release : signingConfigs.debug`,
    )

    if (!src.includes('signingConfigs.release')) {
      throw new Error('with-release-signing: could not patch android/app/build.gradle')
    }
    cfg.modResults.contents = src
    return cfg
  })
}

// The template's 512 MiB metaspace runs out during R8 (minifyRelease) on this app.
const JVM_ARGS = '-Xmx4096m -XX:MaxMetaspaceSize=1024m'

function setProperty(props, key, value) {
  const rest = props.filter((item) => !(item.type === 'property' && item.key === key))
  rest.push({ key, type: 'property', value })
  return rest
}

function withGradleSettings(config, architectures) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = setProperty(cfg.modResults, 'org.gradle.jvmargs', JVM_ARGS)
    if (architectures) cfg.modResults = setProperty(cfg.modResults, 'reactNativeArchitectures', architectures)
    return cfg
  })
}

module.exports = function withReleaseSigning(config, { architectures } = {}) {
  return withGradleSettings(withReleaseSigningGradle(config), architectures)
}
