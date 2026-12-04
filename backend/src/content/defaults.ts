// Types + default content for the admin-editable settings (site, hero, services). Stored values in the Setting table override these.
// The same types are mirrored in frontend/lib/content.ts (the API contract).
export type Site = {
  companyName: string; tagline: string; phone: string; phone2: string; lineId: string; email: string;
  address: string; workDays: string;
  /** Optional, shown only when filled in: company registration no. and contractor/engineer licence no. */
  regNo: string; license: string;
  rateBuild: number; rateRenovate: number; rateInterior: number; rateExtension: number;
};
export const defaultSite: Site = {
  companyName: "บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด",
  tagline: "รับเหมาก่อสร้าง ปรับปรุงรีโนเวท ซ่อมแซมอาคาร รวมทั้งระบบประปาและระบบสุขาภิบาล",
  phone: "062-989-5256", phone2: "", lineId: "@permpoon", email: "phoemphoon.pp@gmail.com",
  address: "สำนักงานใหญ่ เลขที่ 19/57 ซอยเลียบคลองสอง 27 แขวงสามวาตะวันตก เขตคลองสามวา กรุงเทพมหานคร 10510",
  workDays: "จันทร์ - เสาร์: 08:30 - 17:30 น.",
  regNo: "0105569095178", license: "",
  rateBuild: 14500, rateRenovate: 6500, rateInterior: 9000, rateExtension: 8500,
};

export type Hero = {
  eyebrow: string; lines: [string, string, string]; subtitle: string;
  stats: { label: string; value: string; caption: string }[];
};
export const defaultHero: Hero = {
  eyebrow: "รับเหมาก่อสร้าง • ปรับปรุงรีโนเวท • ซ่อมแซมอาคาร • ระบบประปาและสุขาภิบาล",
  lines: ["สร้างและรีโนเวททุกพื้นที่", "ด้วยมาตรฐานช่างมืออาชีพ", "งบไม่บานปลาย ไม่ทิ้งงาน"],
  subtitle: "บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด ประกอบกิจการรับเหมาก่อสร้าง ปรับปรุงรีโนเวท ซ่อมแซมอาคาร รวมทั้งระบบประปาและระบบสุขาภิบาล ดูแลโดยทีมงานมืออาชีพ สัญญาชัดเจน ตรวจสอบ BOQ ได้ทุกขั้นตอน ส่งมอบงานตรงเวลา พร้อมรับประกันผลงานหลังส่งมอบ",
  stats: [
    { label: "EXPERIENCE", value: "15+ ปี", caption: "ประสบการณ์งานวิศวกรรมช่าง" },
    { label: "DELIVERY", value: "1,200+", caption: "โครงการที่ส่งมอบสำเร็จ" },
    { label: "GUARANTEE", value: "100%", caption: "การันตีตามสัญญา ไม่ทิ้งงาน" },
    { label: "CLIENT TRUST", value: "4.9 / 5", caption: "ความพึงพอใจจากเจ้าของบ้าน" },
  ],
};

export type Service = { title: string; desc: string; points: string[] };
export const defaultServices: Service[] = [
  { title: "รับเหมาก่อสร้างบ้านและอาคาร", desc: "สร้างบ้านเดี่ยว ทาวน์โฮม อาคารพาณิชย์ และโกดังเก็บสินค้า ออกแบบตามหลักวิศวกรรมพร้อมยื่นขออนุญาตก่อสร้างครบวงจร", points: ["งานโครงสร้าง คสล. / โครงสร้างเหล็ก", "สถาปัตย์ 2D / 3D Perspective"] },
  { title: "รีโนเวทบ้าน คอนโด ทาวน์โฮม", desc: "ปรับปรุงบ้านเก่าให้สวยทันสมัย ปรับแปลน รื้อถอน เสริมโครงสร้าง และแก้ปัญหาน้ำรั่วซึมทรุดร้าวอย่างถาวร", points: ["รื้อถอนและเสริมกำลังโครงสร้าง", "ปูกระเบื้อง ทาสี เปลี่ยนระบบไฟประปา"] },
  { title: "ตกแต่งภายใน & บิวท์อิน (Built-in)", desc: "ออกแบบตกแต่งสไตล์ Minimal, Modern, Nordic บิวท์อินตู้เสื้อผ้า ครัว ห้องนั่งเล่น วัสดุ HMR กันชื้น Soft-close", points: ["ไม้ HMR เกรดกันชื้น ไม่บวมน้ำ", "ออกแบบภาพ 3D เสมือนจริงก่อนผลิต"] },
  { title: "งานต่อเติมครัว หลังคา และโรงรถ", desc: "ต่อเติมครัวหลังบ้าน โรงรถหน้าบ้าน ลงเสาเข็มไมโครไพล์แยกโครงสร้าง ป้องกันปัญหาการทรุดตัวและดึงรั้ง 100%", points: ["เสาเข็มไมโครไพล์ Spun Micropile", "โครงสร้างแยกอิสระจากตัวบ้านเดิม"] },
  { title: "งานระบบ ไฟฟ้า ประปา สุขาภิบาล", desc: "ติดตั้งตู้เมนไฟ เดินสายไฟร้อยท่อ เดินท่อน้ำดี PPR ท่อน้ำเสีย ได้มาตรฐานการไฟฟ้านครหลวงและการประปา", points: ["เบรกเกอร์กันดูด RCBO สายดิน", "ท่อน้ำดีเชื่อมความร้อน ไร้รั่วซึม"] },
  { title: "สำรวจหน้างาน ออกแบบ & ทำ BOQ", desc: "บริการส่งวิศวกรเข้าวัดพื้นที่จริง ให้คำแนะนำแนวทางก่อสร้าง พร้อมจัดทำใบเสนอราคา BOQ ละเอียดไม่มีหมกเม็ด", points: ["สำรวจฟรี ไม่มีค่าใช้จ่ายและข้อผูกมัด", "เอกสาร BOQ แยกวัสดุ-ค่าแรงชัดเจน"] },
];
