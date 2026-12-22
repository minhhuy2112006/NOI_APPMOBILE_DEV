/** UUID v4 cho mã yêu cầu chống gửi trùng; không dùng cho mục đích bảo mật. */
export function newId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (mark) => {
    const value = Math.floor(Math.random() * 16);
    return (mark === 'x' ? value : (value % 4) + 8).toString(16);
  });
}
