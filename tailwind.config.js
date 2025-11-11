module.exports = {
  content: ['./public/index.html', './src/**/*.{js,jsx,ts,tsx}'],
  safelist: [
    // Colors (bg, text, border, ring) commonly toggled dynamically
    { pattern: /(bg|text|border|ring)-(gray|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(100|200|300|400|500|600|700|800|900)/ },
    // Spacing and layout utilities that may be constructed
    { pattern: /(p|px|py|m|mx|my)-(0|0\.5|1|1\.5|2|2\.5|3|3\.5|4|5|6|8|10|12)/ },
    // Grid/cols
    { pattern: /grid-cols-(1|2|3|4|5|6|12)/ },
    { pattern: /col-span-(1|2|3|4|5|6|12)/ },
    // Sizing
    { pattern: /(w|h)-(4|6|8|10|12|16|20|24|32|40|48|56|64|72|80|96)/ },
    // Rounding and shadows
    { pattern: /rounded(-(sm|md|lg|xl|2xl|full))?/ },
    { pattern: /shadow(-(sm|md|lg|xl|2xl))?/ },
  ],
  theme: { extend: {} },
  plugins: [],
};
