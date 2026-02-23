import { jsPDF } from "jspdf";

async function fetchFontBase64(url: string): Promise<string> {
  const res = await fetch(url);
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

let fontsLoaded = false;
let regularBase64 = "";
let boldBase64 = "";

export async function loadFonts(): Promise<void> {
  if (fontsLoaded) return;
  [regularBase64, boldBase64] = await Promise.all([
    fetchFontBase64("/fonts/Roboto-Regular.ttf"),
    fetchFontBase64("/fonts/Roboto-Bold.ttf"),
  ]);
  fontsLoaded = true;
}

export function applyFonts(doc: jsPDF): void {
  doc.addFileToVFS("Roboto-Regular.ttf", regularBase64);
  doc.addFileToVFS("Roboto-Bold.ttf", boldBase64);
  doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  doc.addFont("Roboto-Bold.ttf", "Roboto", "bold");
  doc.setFont("Roboto", "normal");
}

export async function loadLogoBase64(): Promise<string> {
  const res = await fetch("/images/logo-qazjihaz-blank.png");
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return "data:image/png;base64," + btoa(binary);
}
