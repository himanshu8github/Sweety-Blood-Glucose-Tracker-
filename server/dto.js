import { validate } from "../shared.js";
export function readingDto(body) {
  const { day, slot, value } = body || {};
  const reading = { day, slot, value };
  const error = validate(reading);
  if (error) throw Object.assign(new Error(error), { status: 400 });
  return reading;
}
export function paginationDto({ page = "1", limit = "20" }) {
  if (
    ![page, limit].every(
      (n) => typeof n === "string" && /^[1-9]\d{0,7}$/.test(n),
    ) ||
    +limit > 100
  )
    throw Object.assign(
      new Error("Enter a positive page and limit (maximum 100 per page)."),
      { status: 400 },
    );
  return { take: +limit, skip: (page - 1) * limit };
}
