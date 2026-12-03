// Static page copy + the API contract types. The admin-editable content (site, hero, services) is served by the backend (GET /api/content).
export type Site = {
  companyName: string; tagline: string; phone: string; phone2: string; lineId: string; email: string;
  address: string; workDays: string;
  /** Optional, shown only when filled in: company registration no. and contractor/engineer licence no. */
  regNo: string; license: string;
  rateBuild: number; rateRenovate: number; rateInterior: number; rateExtension: number;
};

export type Hero = {
  eyebrow: string; lines: [string, string, string]; subtitle: string;
  stats: { label: string; value: string; caption: string }[];
};

export type Service = { title: string; desc: string; points: string[] };

export const about = {
  established: "EST. 2008",
  title: "สำนักงานใหญ่ มีตัวตนจริง เขตคลองสามวา กรุงเทพฯ",
  body: [
    "บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด (Poemphoon Construction Co., Ltd.) ประกอบกิจการรับเหมาก่อสร้าง ปรับปรุงรีโนเวท ซ่อมแซมอาคารทุกประเภท รวมทั้งงานระบบประปาและระบบสุขาภิบาลครบวงจร ก่อตั้งขึ้นจากความมุ่งมั่นที่จะยกระดับมาตรฐานงานก่อสร้างและงานระบบให้ได้คุณภาพ ตรงตามหลักวิศวกรรม",
    "เรามุ่งเน้นการทำงานด้วยความซื่อสัตย์ โปร่งใส มีเอกสาร BOQ ละเอียดระบุยี่ห้อและสเปกวัสดุทุกรายการ และการแบ่งงวดงานที่สมเหตุสมผล เพื่อแก้ปัญหาช่างทิ้งงานหรืองบบานปลาย พร้อมบริการดูแลรับประกันหลังส่งมอบงานอย่างจริงใจ",
  ],
  vision: "เป็นบริษัทรับเหมาก่อสร้างและรีโนเวทที่ลูกค้าไว้วางใจสูงสุด ด้วยมาตรฐานวิศวกรรมที่ถูกต้องและซื่อสัตย์",
  mission: "ส่งมอบผลงานตรงเวลา ใช้วัสดุมาตรฐาน มอก. คุมงบได้ 100% พร้อมบริการรับประกันหลังการขายจริงใจ",
};

export const steps = [
  { t: "ปรึกษาเบื้องต้น", d: "แจ้งขนาดพื้นที่ สเปกที่ต้องการ และงบประมาณ" },
  { t: "สำรวจหน้างานฟรี", d: "ทีมวิศวกรเข้าวัดพื้นที่จริง ให้คำแนะนำเชิงโครงสร้าง" },
  { t: "ทำ BOQ & สัญญา", d: "ทำรายการวัสดุชัดเจน แบ่งงวดงานโปร่งใสตามเนื้องาน" },
  { t: "เริ่มงานก่อสร้าง", d: "วิศวกรและโฟร์แมนคุมงาน พร้อมรายงานความคืบหน้ารายสัปดาห์" },
  { t: "ตรวจรับ & รับประกัน", d: "ส่งมอบงานเรียบร้อย พร้อมใบรับประกันผลงาน 1-5 ปี" },
];

export const categories = [
  { key: "all", label: "ทั้งหมด" },
  { key: "build", label: "สร้างบ้าน" },
  { key: "renovation", label: "รีโนเวท" },
  { key: "interior", label: "ตกแต่งภายใน" },
  { key: "extension", label: "งานต่อเติม" },
] as const;

export const areas = [
  { title: "1. กรุงเทพมหานครและปริมณฑล (เข้าสำรวจได้ทันที)", tag: "สำรวจฟรี", places: ["กรุงเทพฯ (ทุกเขต)", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "สมุทรสาคร", "นครปฐม"] },
  { title: "2. ภาคกลางและภาคตะวันออก (โครงการพิเศษ)", tag: "นัดหมายล่วงหน้า", places: ["ชลบุรี (พัทยา/ศรีราชา)", "ระยอง", "ฉะเชิงเทรา", "อยุธยา", "สระบุรี", "อื่นๆ ตามตกลง"] },
];

export const estimator = {
  types: [
    { key: "build", label: "สร้างบ้านใหม่", rateKey: "rateBuild" },
    { key: "renovate", label: "รีโนเวททั้งหลัง", rateKey: "rateRenovate" },
    { key: "interior", label: "ตกแต่งภายใน", rateKey: "rateInterior" },
    { key: "extension", label: "ต่อเติมครัว/โรงรถ", rateKey: "rateExtension" },
  ] as const,
  tiers: [{ label: "Standard", mult: 1 }, { label: "Premium", mult: 1.25 }, { label: "Luxury", mult: 1.6 }],
  timeline: (a: number) => (a <= 50 ? "3 - 6 สัปดาห์" : a <= 150 ? "2 - 4 เดือน" : a <= 300 ? "5 - 7 เดือน" : "8 - 12 เดือน"),
};

/** Protections the company already promises elsewhere on the page (FAQ / hero), gathered in one place. */
export const guarantees = [
  { t: "สัญญาว่าจ้างมาตรฐาน", d: "ทำสัญญาเป็นลายลักษณ์อักษร ระบุขอบเขตงานและกำหนดส่งมอบชัดเจน" },
  { t: "BOQ ละเอียดทุกรายการ", d: "แนบรายการวัสดุและค่าแรงครบ ตรวจสอบและเทียบราคาได้ก่อนเซ็น" },
  { t: "วิศวกรคุมงานทุกสัปดาห์", d: "มีวิศวกรเข้าตรวจหน้างานและรายงานความคืบหน้าเป็นระยะ" },
  { t: "รับประกันหลังส่งมอบ", d: "โครงสร้าง 1-5 ปี ระบบไฟฟ้า ประปา สี และรอยรั่วซึม 1 ปีเต็ม" },
  { t: "เข้าตรวจภายใน 48 ชม.", d: "หากพบปัญหาหลังส่งมอบ ทีมงานเข้าตรวจสอบภายใน 48 ชั่วโมง" },
  { t: "สำรวจและทำ BOQ ฟรี", d: "ในกรุงเทพฯ และปริมณฑล ไม่มีค่าใช้จ่ายและไม่มีข้อผูกมัด" },
];

export const faqs = [
  { q: "บริษัท เพิ่มพูน การันตีไม่ทิ้งงานอย่างไร?", a: "เรามีการทำสัญญาว่าจ้างมาตรฐานแนบรายการ BOQ ละเอียด และแบ่งจ่ายเงินเป็นงวดๆ ตามเนื้องานที่ส่งมอบจริง 4-6 งวด ไม่มีการเรียกเก็บเงินก้อนโตก่อนเริ่มงาน" },
  { q: "การนัดสำรวจหน้างานและขอใบเสนอราคา มีค่าใช้จ่ายไหม?", a: "ในพื้นที่กรุงเทพฯ และปริมณฑล เราบริการส่งวิศวกรเข้าสำรวจหน้างานและจัดทำ BOQ ให้ฟรี ไม่มีค่าใช้จ่ายและไม่มีข้อผูกมัดใดๆ ครับ" },
  { q: "มีการรับประกันงานหลังส่งมอบกี่ปี?", a: "รับประกันโครงสร้าง 1 - 5 ปี และรับประกันงานระบบไฟฟ้า ประปา สี และรอยรั่วซึม 1 ปีเต็ม พร้อมมีทีมเข้าตรวจสอบภายใน 48 ชั่วโมงหากพบปัญหา" },
  { q: "มีบริการช่วยยื่นขออนุญาตก่อสร้างและสินเชื่อธนาคารหรือไม่?", a: "มีครบถ้วนครับ ทางบริษัทมีวิศวกรและสถาปนิกเซ็นรับรองแบบสำหรับการยื่นขออนุญาตกับสำนักงานเขต และจัดเตรียมเอกสาร BOQ สำหรับยื่นกู้กับสถาบันการเงินได้ทันที" },
];

/** Office pin. Street-level position of ซอยเลียบคลองสอง 27 (OpenStreetMap). Replace with the exact point from Google Maps ("share" > coordinates) once confirmed. */
export const officeMap = { lat: 13.8659277, lng: 100.7170752 };

export const serviceOptions = ["สร้างบ้านใหม่", "รีโนเวทบ้าน/คอนโด", "ตกแต่งภายใน บิวท์อิน", "งานต่อเติมครัว/โรงรถ", "อื่นๆ"];
