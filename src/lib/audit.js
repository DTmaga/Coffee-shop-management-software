import { insert } from '../db/index.js';
import { nowIso } from './time.js';

/**
 * Ghi Audit log (append-only, có trigger chặn sửa/xóa).
 * actorId = null ⇒ hệ thống.
 */
export function audit(actorId, action, entityType, entityId, summary, details) {
  insert('audit_logs', {
    created_at: nowIso(), actor_id: actorId ?? null, action, entity_type: entityType,
    entity_id: entityId ?? null, summary, details: details ? JSON.stringify(details) : null,
  });
}
