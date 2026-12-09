/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require("../../brand/tokens/tailwind-preset.cjs")],
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  corePlugins: { preflight: false },
};
