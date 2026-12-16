export const PRODUCTS = {
  cereal: { name: "Cereal", wholesale: 200, price: 550 },
  snacks: { name: "Snacks", wholesale: 100, price: 300 },
  pantry: { name: "Pantry goods", wholesale: 150, price: 400 },
  home: { name: "Household", wholesale: 200, price: 500 },
  drinks: { name: "Drinks", wholesale: 100, price: 350 },
};

export function formatMoney(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const euros = Math.floor(abs / 100);
  const rem = abs % 100;
  if (rem === 0) return `${sign}€${euros}`;
  return `${sign}€${euros}.${String(rem).padStart(2, "0")}`;
}
