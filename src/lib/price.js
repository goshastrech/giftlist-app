export const PRICE_RANGES = [
  { value: "all", label: "Any price", test: () => true },
  { value: "0-50", label: "Up to 50", test: (n) => n !== null && n <= 50 },
  { value: "50-100", label: "50 – 100", test: (n) => n !== null && n > 50 && n <= 100 },
  { value: "100+", label: "Over 100", test: (n) => n !== null && n > 100 },
]

// Достаём число из текста цены: "$89", "1 200 ₴", "45,50 €" → 89 / 1200 / 45.5
export function priceNumber(text) {
  if (!text) return null
  const s = String(text).replace(/(?<=\d)[,\s.](?=\d{3}(\D|$))/g, "").replace(",", ".")
  const m = s.match(/\d+(\.\d+)?/)
  return m ? parseFloat(m[0]) : null
}

