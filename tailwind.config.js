/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
      colors: {
        // Chart series (validated categorical slots 1 and 2).
        series: { monthly: "#2a78d6", milestone: "#eb6834" },
      },
    },
  },
  plugins: [],
};
