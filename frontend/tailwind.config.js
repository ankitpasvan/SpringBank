/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./src/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                // SpringBank's own identity: deep navy + teal + amber.
                // Deliberately NOT Wise's lime/forest-green palette.
                brand: {
                    50: '#f0fdfa',
                    100: '#ccfbf1',
                    200: '#99f6e4',
                    300: '#5eead4',
                    400: '#2dd4bf',
                    500: '#14b8a6',
                    600: '#0d9488',
                    700: '#0f766e',
                    800: '#115e59',
                    900: '#134e4a',
                },
                accent: '#f59e0b',
                accentDark: '#d97706',
                lime: { accent: '#9fe870' },
                ink: '#0f2a43',
                mist: '#f4f6f8',
            },
            fontFamily: {
                sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
            },
            boxShadow: {
                card: '0 1px 2px rgba(15, 42, 67, 0.05), 0 4px 16px rgba(15, 42, 67, 0.06)',
                lift: '0 4px 12px rgba(15, 42, 67, 0.08), 0 12px 32px rgba(15, 42, 67, 0.10)',
            },
        },
    },
    plugins: [],
};