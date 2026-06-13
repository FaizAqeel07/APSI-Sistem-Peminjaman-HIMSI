// Format number to Rupiah currency
export function formatRupiah(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}

// Calculate diff in days between two dates
export function getDurationDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 0;
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return isNaN(diffDays) ? 0 : (diffDays === 0 ? 1 : diffDays);
}

// Format date into human-readable Indonesian format
export function formatDateIndo(dateStr: string | Date | null): string {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

// Format time to HH:MM:SS
export function formatTime(date: Date): string {
  return date.toTimeString().split(" ")[0];
}

// Client cookie utility helpers
export function setCookie(name: string, value: string, days = 7) {
  let expires = "";
  if (days) {
    const date = new Date();
    date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
    expires = "; expires=" + date.toUTCString();
  }
  document.cookie = name + "=" + (value || "") + expires + "; path=/";
}

export function getCookie(name: string): string | null {
  const nameEQ = name + "=";
  const ca = document.cookie.split(";");
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === " ") c = c.substring(1, c.length);
    if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
  }
  return null;
}

export function eraseCookie(name: string) {
  document.cookie = name + "=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;";
}

// Get high-quality fallback image for assets based on name keywords or category
export function getAssetImage(foto: string | null, kategori: string, namaAset: string): string {
  if (foto && foto.trim() !== "") return foto;

  const nameLower = (namaAset || "").toLowerCase();

  // 1. Keyword check for specific asset images
  if (nameLower.includes("kamera") || nameLower.includes("camera") || nameLower.includes("dslr") || nameLower.includes("mirrorless")) {
    return "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=640&q=80"; // Camera
  }
  if (nameLower.includes("proyektor") || nameLower.includes("projector")) {
    return "https://images.unsplash.com/photo-1535016120720-40c646be5580?w=640&q=80"; // Projector
  }
  if (nameLower.includes("speaker") || nameLower.includes("sound") || nameLower.includes("audio") || nameLower.includes("jbl")) {
    return "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=640&q=80"; // Speaker
  }
  if (nameLower.includes("laptop") || nameLower.includes("notebook") || nameLower.includes("asus") || nameLower.includes("acer") || nameLower.includes("macbook")) {
    return "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=640&q=80"; // Laptop
  }
  if (nameLower.includes("ruang") || nameLower.includes("aula") || nameLower.includes("sekre") || nameLower.includes("rapat")) {
    return "https://images.unsplash.com/photo-1497366216548-37526070297c?w=640&q=80"; // Room/Facility
  }

  // 2. Category fallback if no keywords matched
  switch (kategori) {
    case "Elektronik":
      return "https://images.unsplash.com/photo-1468436139062-f60a71c5c892?w=640&q=80";
    case "Fasilitas":
      return "https://images.unsplash.com/photo-1497366216548-37526070297c?w=640&q=80";
    case "Digital":
      return "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=640&q=80";
    case "Akun":
      return "https://images.unsplash.com/photo-1563986768609-322da13575f3?w=640&q=80";
    case "Perlengkapan":
      return "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=640&q=80";
    default:
      return "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=640&q=80";
  }
}
