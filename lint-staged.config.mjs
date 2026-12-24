/** @type {import('lint-staged').Configuration} */
const config = {
  "*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}": [
    "eslint --fix --max-warnings=0 --no-warn-ignored",
    "prettier --write",
  ],
  "*.{json,md,css,yml,yaml}": ["prettier --write"],
};

export default config;
