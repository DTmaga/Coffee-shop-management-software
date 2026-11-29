// Bus sự kiện realtime (SSE). Mỗi client có tập "khóa nhận": vị trí làm việc
// ('owner' | 'staff' | 'barista') và 'user:<id>'.
const clients = new Set();
const history = [];          // vòng đệm để phát lại theo last_event_id
const HISTORY_MAX = 500;
let seq = 0;

export function addClient(client) { clients.add(client); return () => clients.delete(client); }
export const clientCount = () => clients.size;

/**
 * Phát sự kiện. `to`: mảng khóa nhận, ví dụ ['staff','barista','owner','user:5'].
 */
export function emit(event, data, to) {
  const ev = { id: String(++seq), event, data, to };
  history.push(ev);
  if (history.length > HISTORY_MAX) history.shift();
  for (const c of clients) if (matches(c, ev)) c.send(ev);
}
export const matches = (c, ev) => ev.to.some((k) => c.keys.includes(k));
export const since = (lastId) => history.filter((e) => Number(e.id) > Number(lastId));

export const ALL = ['owner', 'staff', 'barista'];
