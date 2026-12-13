const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return dateFormatter.format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return `${dateFormatter.format(date)} at ${timeFormatter.format(date)}`;
}

export function hasStarted(iso: string): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return true;
  return date.getTime() <= Date.now();
}

const categoryColors: Record<string, string> = {
  concert: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30",
  conference: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  sports: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  theatre: "bg-amber-500/15 text-amber-300 border-amber-500/30",
};

export function categoryColor(category: string): string {
  return (
    categoryColors[category.toLowerCase()] ??
    "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
  );
}

export function toDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}
