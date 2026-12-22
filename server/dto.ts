import type { ReadingInput } from "../shared.ts";
import { validate } from "../shared.ts";
export function readingDto(body: unknown): ReadingInput {
  const { day, slot, value } = (body ?? {}) as Partial<ReadingInput>;
  const reading = { day, slot, value };
  const error = validate(reading);
  if (error) throw Object.assign(new Error(error), { status: 400 });
  return reading as ReadingInput;
}
export function paginationDto({
  page = "1",
  limit = "20",
}: Record<string, unknown>) {
  if (
    ![page, limit].every(
      (n) => typeof n === "string" && /^[1-9]\d{0,7}$/.test(n),
    ) ||
    Number(limit) > 100
  )
    throw Object.assign(
      new Error("Enter a positive page and limit (maximum 100 per page)."),
      { status: 400 },
    );
  return { take: Number(limit), skip: (Number(page) - 1) * Number(limit) };
}
