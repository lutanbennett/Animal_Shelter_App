/** A count with thousands commas (1,110). The same in every language: Thai and Lao write them this way too. */
export const formatCount = (n: number) => n.toLocaleString("en-US");
