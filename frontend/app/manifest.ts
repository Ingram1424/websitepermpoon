import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด",
    short_name: "เพิ่มพูน",
    description: "รับเหมาก่อสร้าง รีโนเวท ระบบประปาและสุขาภิบาล",
    lang: "th",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f7fb",
    theme_color: "#0c3c7a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
