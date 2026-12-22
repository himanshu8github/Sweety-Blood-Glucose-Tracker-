export const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
export const today = () =>
  new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export function validate({ day, slot, value }) {
  if (
    typeof day !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    day < "0001-01-01" ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    return "Choose a valid date.";
  if (day > today()) return "Date cannot be in the future.";
  if (!Number.isInteger(slot) || !slots[slot]) return "Choose a time slot.";
  if (value == null || value === "") return "Please enter a glucose value.";
  if (!Number.isInteger(value) || value < 40 || value > 600)
    return "Enter a whole number between 40 and 600 mg/dl.";
}
