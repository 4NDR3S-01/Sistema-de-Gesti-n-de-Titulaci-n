/**
 * Igual que app.json, salvo una cosa: el tráfico HTTP sin cifrar solo se permite
 * cuando la app apunta a un servidor http:// (desarrollo en la red local).
 * El APK de producción habla solo HTTPS.
 */
module.exports = ({ config }) => {
  const insecure = (process.env.EXPO_PUBLIC_API_URL ?? "").startsWith("http://");
  return {
    ...config,
    plugins: config.plugins.map((plugin) =>
      Array.isArray(plugin) && plugin[0] === "expo-build-properties"
        ? [plugin[0], { ...plugin[1], android: { ...plugin[1].android, usesCleartextTraffic: insecure } }]
        : plugin,
    ),
  };
};
