export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status; this.code = code; this.details = details;
  }
}
export const E = {
  validation: (message = 'Dữ liệu không hợp lệ', details) => new AppError(422, 'VALIDATION_ERROR', message, details),
  unauth: (m = 'Chưa đăng nhập hoặc phiên đã hết hạn') => new AppError(401, 'UNAUTHENTICATED', m),
  forbidden: (m = 'Không có quyền thực hiện thao tác này', d) => new AppError(403, 'FORBIDDEN', m, d),
  notFound: (what = 'Đối tượng') => new AppError(404, 'NOT_FOUND', `${what} không tồn tại`),
  conflict: (code, message, details) => new AppError(409, code, message, details),
  state: (current, message = 'Không thể chuyển trạng thái từ trạng thái hiện tại') =>
    new AppError(409, 'INVALID_STATE_TRANSITION', message, { current_status: current }),
};
