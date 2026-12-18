/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif']
      },
      colors: {
        dossier: {
          bg: 'var(--bg-primary)',
          surface: 'var(--surface-main)',
          subtle: 'var(--surface-secondary)',
          ink: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          border: 'var(--border-primary)',
          divider: 'var(--border-secondary)',
          accent: 'var(--accent)',
          'accent-hover': 'var(--accent-hover)',
          success: 'var(--success)',
          warning: 'var(--warning)',
          danger: 'var(--danger)'
        }
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(23, 25, 29, 0.03)',
        xs: '0 1px 3px 0 rgba(23, 25, 29, 0.05), 0 1px 2px -1px rgba(23, 25, 29, 0.03)',
        soft: '0 6px 20px -4px rgba(23, 25, 29, 0.06), 0 2px 6px -2px rgba(23, 25, 29, 0.03)',
        panel: '0 12px 32px -8px rgba(23, 25, 29, 0.09)'
      }
    }
  },
  plugins: []
};
