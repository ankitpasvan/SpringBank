/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./src/**/*.{js,jsx,mdx}'],
    theme: {
        extend: {
            colors: {
                // SpringBank identity — "Spring" direction:
                // deep midnight ink, spring emerald, sun amber.
                // Inspired by Brex's dark sophistication, Chime's
                // friendly green and Jupiter's bold colour blocks —
                // but this palette is SpringBank's own.
                brand: {
                    50: '#E8FAF3',
                    100: '#C6F2E1',
                    200: '#8FE7C4',
                    300: '#45D6A0',
                    400: '#14C184',
                    500: '#00B578',
                    600: '#009E68',
                    700: '#007E54',
                    800: '#006343',
                    900: '#004F36',
                },
                ink: '#0A1F33',
                mist: '#F4F7F5',
                accent: '#FFB020',
                accentDark: '#E89A00',
                lime: { accent: '#9FE870' },
            },
            fontFamily: {
                sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
            },
            boxShadow: {
                card: '0 1px 3px rgba(10,31,51,0.08), 0 1px 2px rgba(10,31,51,0.04)',
                lift: '0 10px 30px rgba(10,31,51,0.14), 0 2px 6px rgba(10,31,51,0.06)',
            },
        },
    },
    plugins: [],
}
