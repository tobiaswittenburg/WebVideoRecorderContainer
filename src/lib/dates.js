// The value format of <input type="datetime-local">, in the browser's timezone.
export function toLocalInput(date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export const formatDateTime = (value) => new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
