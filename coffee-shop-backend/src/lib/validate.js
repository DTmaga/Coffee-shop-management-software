import { z } from 'zod';
import { E } from './errors.js';

export { z };

/** Kiểm tra dữ liệu theo schema zod; lỗi ⇒ 422 VALIDATION_ERROR kèm details.fields */
export function parse(schema, data) {
  const r = schema.safeParse(data ?? {});
  if (r.success) return r.data;
  const fields = {};
  for (const i of r.error.issues) fields[i.path.join('.') || '_'] = i.message;
  throw E.validation('Dữ liệu không hợp lệ', { fields });
}

// Kiểu dùng lại
export const id = z.coerce.number().int().positive();
export const money = z.number().int().min(0);
export const qty = z.number().int().min(0);
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Định dạng YYYY-MM-DD')
  .refine((s) => {
    const parsed = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === s;
  }, 'Ngày không hợp lệ');
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Định dạng YYYY-MM');
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Định dạng HH:MM');
export const datetime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Thời gian ISO 8601 không hợp lệ');
export const bool = z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean());
export const page = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(200).default(50),
});
