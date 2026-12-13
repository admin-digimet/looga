const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders || []), require('node:path').resolve(__dirname, '../packages')];

module.exports = withNativeWind(config, { input: './src/global.css' });
