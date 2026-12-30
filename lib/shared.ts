export const slots = ["9 AM – 12 PM", "12 PM – 3 PM", "3 PM – 6 PM"];
export const busy = ["Assigned", "Filled", "Dispatched", "In transit"];
export const roles = [
  "Customer",
  "Administrator",
  "Zone Officer",
  "Hydrant Operator",
  "Driver",
];
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Karachi" }).format(
    new Date(),
  );
export const money = (n: number) => "Rs. " + n.toLocaleString("en-US");
export type Row = Record<string, any>;
