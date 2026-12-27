/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                obsidian: '#0b0f19',
                gold: {
                    300: '#f3d982',
                    400: '#e2c04d',
                    500: '#d4af37',
                    600: '#b8921c',
                },
                surface: '#f6f7f9',
            },
        },
    },
    plugins: [],
}
