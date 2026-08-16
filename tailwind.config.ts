import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        operation: {
          ink: '#26262b',
          surface: '#f4f5f7',
          line: '#d8dbe2',
          accent: '#e2001a',
          softRed: '#fff1f2'
        }
      },
      boxShadow: {
        panel: '0 1px 2px rgba(15, 23, 42, 0.08)'
      }
    }
  },
  plugins: []
} satisfies Config;
