import animate from "tailwindcss-animate";

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		opacity: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, `${i / 100}`])),
  		borderRadius: {
  			'ora-field': 'var(--ora-radius-field)',
  			'ora-button': 'var(--ora-radius-button)',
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
  				'base': 'hsl(var(--ora-base) / <alpha-value>)',
  				'surface': 'hsl(var(--ora-surface) / <alpha-value>)',
  				'panel': 'hsl(var(--ora-panel) / <alpha-value>)',
  				'field': 'hsl(var(--ora-field) / <alpha-value>)',
  				'raised': 'hsl(var(--ora-raised) / <alpha-value>)',
  				'line': 'hsl(var(--ora-line) / <alpha-value>)',
  				'line-strong': 'hsl(var(--ora-line-strong) / <alpha-value>)',
  				'champagne': 'hsl(var(--ora-champagne) / <alpha-value>)',
  				'cream': 'hsl(var(--ora-cream) / <alpha-value>)',
  				'parchment': 'hsl(var(--ora-parchment) / <alpha-value>)',
  				'text': 'hsl(var(--ora-text) / <alpha-value>)',
  				'muted': 'hsl(var(--ora-muted) / <alpha-value>)',
  				'on-champagne': 'hsl(var(--ora-on-champagne) / <alpha-value>)',
  				'error': 'hsl(var(--ora-error) / <alpha-value>)',
  				'focus': 'hsl(var(--ora-focus) / <alpha-value>)',
  				'steel': 'hsl(var(--ora-steel) / <alpha-value>)',
  				'steel-hi': 'hsl(var(--ora-steel-hi) / <alpha-value>)',
  				'steel-lo': 'hsl(var(--ora-steel-lo) / <alpha-value>)'
  			},
  			// Public inner pages — light editorial canvas (src/design/public.css)
  			pub: {
  				canvas: 'var(--pub-canvas)',
  				plane: 'var(--pub-plane)',
  				field: 'var(--pub-field)',
  				ink: 'var(--pub-ink)',
  				muted: 'var(--pub-muted)',
  				line: 'var(--pub-line)',
  				'line-strong': 'var(--pub-line-strong)',
  				accent: 'var(--pub-accent)',
  				oak: 'var(--pub-oak)',
  				deep: 'var(--pub-deep)',
  				'on-deep': 'var(--pub-on-deep)',
  				'on-deep-muted': 'var(--pub-on-deep-muted)',
  				steel: 'var(--pub-steel)',
  				'steel-hi': 'var(--pub-steel-hi)',
  				'steel-lo': 'var(--pub-steel-lo)',
  				focus: 'var(--pub-focus)',
  				error: 'var(--pub-error)',
  				success: 'var(--pub-success)'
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
  			'ora-text': ['var(--ora-font-text)'],
  			'ora-note': ['var(--ora-font-note)'],
  			marker: ['var(--font-marker)']
  		},
  		fontSize: {
  			'ora-hero-lead': ['var(--ora-hero-lead-size)', { lineHeight: '1.08', letterSpacing: '0' }],
  			'ora-hero-key': ['var(--ora-hero-key-size)', { lineHeight: '1.05', letterSpacing: '0' }],
  			'ora-chapter': ['var(--ora-chapter-size)', { lineHeight: '1.08', letterSpacing: '0' }]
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
  			'ora-label': 'var(--ora-label-tracking)',
  			'ora-nav': 'var(--ora-nav-tracking)',
  			'ora-wide': 'var(--ora-wide-tracking)'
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
