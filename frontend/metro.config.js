const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Allow .wasm files to pass as binary assets (not parsed as JS)
config.resolver.assetExts.push('wasm');

const sqliteRoot = path.join(__dirname, 'node_modules', 'expo-sqlite');
const sqliteWebDir = path.join(sqliteRoot, 'web');
const sqliteBuildWebEntry = path.join(sqliteRoot, 'build', 'ExpoSQLite.web.js');

// Module name fragments that always belong to the web-only SQLite worker stack
const WEB_MODULE_FRAGMENTS = ['wa-sqlite'];

function shouldStub(context, moduleName, platform) {
  if (platform !== 'web') return false;

  // Direct name match (absolute or scoped imports)
  if (WEB_MODULE_FRAGMENTS.some((f) => moduleName.includes(f))) return true;

  // Any import coming FROM expo-sqlite/web/ directory
  if (context.originModulePath?.startsWith(sqliteWebDir)) return true;

  // Any import coming FROM the web-platform entry ExpoSQLite.web.js
  // (it does: require('../web/SQLiteModule') which is a relative path)
  if (context.originModulePath === sqliteBuildWebEntry) return true;

  return false;
}

const originalResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (shouldStub(context, moduleName, platform)) {
    return { type: 'empty' };
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
