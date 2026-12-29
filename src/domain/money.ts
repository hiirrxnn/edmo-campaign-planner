/** Budgets are whole US dollars everywhere, so there are no cents to round. */
export const formatMoney = (dollars: number) => `$${dollars.toLocaleString("en-US")}`;

export const formatCount = (count: number, singular: string, plural = `${singular}s`) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
