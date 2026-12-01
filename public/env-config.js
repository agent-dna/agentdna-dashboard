// Runtime config placeholder. In Docker, docker/entrypoint.sh overwrites this file with the real
// values; served any other way it stays empty, and the app uses the build-time VITE_* values.
window.__ENV__ = window.__ENV__ || {};
