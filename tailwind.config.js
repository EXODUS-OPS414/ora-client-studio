import animate from "tailwindcss-animate";

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		opacity: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, `${i / 100}`])),
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			success: {
  				DEFAULT: 'hsl(var(--success))',
  				foreground: 'hsl(0 0% 100%)'
  			},
  			sand: 'hsl(var(--sand))',
  			// ORA landing tokens — defined in src/design/tokens.css
  			ora: {
  				ink: 'hsl(var(--ora-ink) / <alpha-value>)',
  				charcoal: 'hsl(var(--ora-charcoal) / <alpha-value>)',
  				cream: 'hsl(var(--ora-cream) / <alpha-value>)',
  				paper: 'hsl(var(--ora-paper) / <alpha-value>)',
  				sand: 'hsl(var(--ora-sand) / <alpha-value>)',
  				white: 'hsl(var(--ora-white) / <alpha-value>)',
  				text: 'hsl(var(--ora-text-on-paper) / <alpha-value>)',
  				muted: 'hsl(var(--ora-muted-on-paper) / <alpha-value>)',
  				'ink-text': 'hsl(var(--ora-text-on-ink) / <alpha-value>)',
  				'ink-muted': 'hsl(var(--ora-muted-on-ink) / <alpha-value>)',
  				error: 'hsl(var(--ora-error) / <alpha-value>)',
  				'error-ink': 'hsl(var(--ora-error-on-ink) / <alpha-value>)',
  				focus: 'hsl(var(--ora-focus) / <alpha-value>)'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)'],
  			'ora-display': ['var(--ora-font-display)'],
  			'ora-text': ['var(--ora-font-text)']
  		},
  		fontSize: {
  			'ora-hook': ['var(--ora-hook-size)', { lineHeight: '0.9', letterSpacing: '-0.03em' }],
  			'ora-chapter': ['var(--ora-chapter-size)', { lineHeight: '1', letterSpacing: '-0.02em' }]
  		},
  		maxWidth: {
  			ora: 'var(--ora-max)'
  		},
  		spacing: {
  			'ora-gutter': 'var(--ora-gutter)',
  			'ora-tap': 'var(--ora-tap)'
  		},
  		transitionTimingFunction: {
  			ora: 'var(--ora-ease)'
  		},
  		transitionDuration: {
  			'ora-fast': 'var(--ora-dur-fast)',
  			ora: 'var(--ora-dur)'
  		},
  		letterSpacing: {
  			eyebrow: 'var(--ora-eyebrow-tracking)'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [animate],
}
