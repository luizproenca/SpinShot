const { withAppBuildGradle, withProjectBuildGradle } = require('@expo/config-plugins');

// R8 8.11.18 (bundled with AGP 8.11.0) writes broken optimization stats into
// the bundle, which Google Play discards. Fixed in 8.11.23 and later.
const R8_VERSION = '8.11.32';

// RevenueCat's Amazon Appstore module ships a global -dontoptimize, which turns
// optimization off for the whole app. Its rules only matter for Amazon builds;
// this app is sold through Google Play and the App Store.
const IGNORED_RULES_FROM = 'com.revenuecat.purchases:purchases-store-amazon';

const DEFAULT_RULES = 'getDefaultProguardFile("proguard-android.txt")';
const OPTIMIZED_RULES = 'getDefaultProguardFile("proguard-android-optimize.txt")';
const RELEASE_RULES_LINE = `proguardFiles ${OPTIMIZED_RULES}, "proguard-rules.pro"`;
const IGNORE_BLOCK = `optimization {
                keepRules {
                    ignoreFrom("${IGNORED_RULES_FROM}")
                }
            }`;
const AGP_CLASSPATH = "classpath('com.android.tools.build:gradle')";
const R8_CLASSPATH = `classpath('com.android.tools:r8:${R8_VERSION}')`;

function replaceOnce(contents, from, to) {
  if (contents.includes(to)) return contents;
  if (!contents.includes(from)) {
    throw new Error(`withR8Optimization: "${from}" not found in the Gradle template`);
  }
  return contents.replace(from, to);
}

module.exports = function withR8Optimization(config) {
  // The template's proguard-android.txt contains -dontoptimize, so R8 would
  // shrink and rename code but never optimize it.
  config = withAppBuildGradle(config, (config) => {
    config.modResults.contents = replaceOnce(
      config.modResults.contents, DEFAULT_RULES, OPTIMIZED_RULES,
    );
    config.modResults.contents = replaceOnce(
      config.modResults.contents,
      RELEASE_RULES_LINE,
      `${RELEASE_RULES_LINE}\n            ${IGNORE_BLOCK}`,
    );
    return config;
  });

  return withProjectBuildGradle(config, (config) => {
    config.modResults.contents = replaceOnce(
      config.modResults.contents, AGP_CLASSPATH, `${R8_CLASSPATH}\n    ${AGP_CLASSPATH}`,
    );
    return config;
  });
};
