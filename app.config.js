// app.json'a eklenen tek şey: Android'de harita için Google Haritalar anahtarı (iOS Apple Haritalar kullanır, anahtar istemez).
// Anahtar koda yazılmaz; ortam değişkeninden okunur. Kurulum: docs/YAYIN.md > Android harita anahtarı.
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_KEY;
  return key ? { ...config, plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey: key }]] } : config;
};
