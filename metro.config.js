// Configuration de Metro (le serveur qui prépare l'app sur le Mac).
// Ajouts pour expo-sqlite en version web (banc d'essai dans le navigateur) — doc Expo SDK 58,
// « expo-sqlite > Web setup ». Sans effet sur l'iPhone.
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// SQLite en version web est un fichier .wasm
config.resolver.assetExts.push('wasm');

// En-têtes qui autorisent SharedArrayBuffer, dont SQLite web a besoin
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
