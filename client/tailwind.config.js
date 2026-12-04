/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        rista: {
          bark: "#3E2C24",
          espresso: "#5A3F31",
          cedar: "#7A5A45",
          oat: "#E8DCCB",
          sage: "#73826F",
          moss: "#556B4F",
          cream: "#F7F2E9"
        }
      },
      boxShadow: {
        soft: "0 12px 30px rgba(62, 44, 36, 0.25)",
      },
      fontFamily: {
        display: ["\"Cormorant Garamond\"", "serif"],
        body: ["\"Manrope\"", "sans-serif"],
      },
      backgroundImage: {
        ristaMesh: "radial-gradient(circle at 20% 10%, rgba(122, 90, 69, 0.35), transparent 32%), radial-gradient(circle at 85% 30%, rgba(85, 107, 79, 0.28), transparent 30%), linear-gradient(120deg, #f7f2e9 0%, #e8dccb 100%)",
      },
      keyframes: {
        fadeLift: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        fadeLift: "fadeLift 700ms ease-out forwards",
      },
    },
  },
  plugins: [],
};
