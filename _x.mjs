import fs from "node:fs";
function sub(f, a, b) {
  const s = fs.readFileSync(f, "utf8");
  if (!s.includes(a)) throw new Error("missing in " + f + ": " + a);
  fs.writeFileSync(f, s.replace(a, () => b));
}

const S = "src/lib/diets/servings.ts";
sub(S, "A serving is one day's food (Lutan, 2026-10-22), so\n * per day", "A diet's servings by size are the total servings for the whole day, not for each\n * meal (one serving at each of two meals is 2), so\n * per day");
sub(S, "/** For display only: up to three decimals", `/** A float sum of exact amounts can land a hair above the true value (0.1 x 70 = 7.000000000000001). */
const EPSILON = 1e-9;

const roundUp = (value: number, step: number) => String(Math.ceil(value * step - EPSILON) / step);

const isGrams = (unit: string) => unit.trim().toLowerCase() === "g";

/**
 * For display only, on the feeding lists: what one dog, or one enclosure, is given. Rounded UP to one
 * decimal place; grams are always whole (#fdrnd, Lutan).
 */
export function roundUpSmall(value: number, unit: string): string {
  return roundUp(value, isGrams(unit) ? 1 : 10);
}

/**
 * For display only, a whole zone's batch: rounded up to a whole number. A total under 1 can be only one
 * or two dogs, so it keeps one decimal like a single dog's.
 */
export function roundUpTotal(value: number, unit: string): string {
  return value < 1 - EPSILON ? roundUpSmall(value, unit) : roundUp(value, 1);
}

/** For display only: up to three decimals`);

const F = "src/app/operations/feeding-list/page.tsx";
sub(F, "import { formatAmount }", "import { formatAmount, roundUpSmall, roundUpTotal }");
sub(F, "const dietBlock = (b: DietBlock) => (", "// A zone's batch rounds up to whole numbers; an enclosure's, like a dog's plate, to one decimal.\n  const dietBlock = (b: DietBlock, round1: typeof roundUpTotal = roundUpTotal) => (");
sub(F, "{formatAmount(l.total)}", "{round1(l.total, l.unit)}");
sub(F, "{formatAmount(l.amount)}", "{roundUpSmall(l.amount, l.unit)}");
sub(F, "{z.blocks.map(dietBlock)}", "{z.blocks.map((b) => dietBlock(b))}");
sub(F, "{e.blocks.map(dietBlock)}", "{e.blocks.map((b) => dietBlock(b, roundUpSmall))}");
sub(F, "list.apart.blocks.map(dietBlock)", "list.apart.blocks.map((b) => dietBlock(b))");
sub(F, "Totals are exact sums of the unrounded per-dog amounts and are\n * rounded once, here, when printed (formatAmount).", "Totals are exact sums of the unrounded per-dog amounts and are\n * rounded UP once, here, when printed (roundUpTotal for a zone, roundUpSmall for an enclosure or a dog).");
sub("src/lib/diets/feeding-build.ts", "when it prints (formatAmount).", "when it prints (servings.ts, roundUpTotal / roundUpSmall).");

const M = "src/app/medical/diets/page.tsx";
sub(M, "import { loadSpecialDiets,", "import { roundUpSmall } from \"@/lib/diets/servings\";\nimport { loadSpecialDiets,");
sub(M, "  const number = (n: number) => String(Number(n.toFixed(3)));\n", "");
sub(M, "withUnit(number(perMeal),", "withUnit(roundUpSmall(perMeal, ing.unit),");
sub(M, "withUnit(number(ing.dailyQuantity),", "withUnit(roundUpSmall(ing.dailyQuantity, ing.unit),");
sub(M, "// A serving is one day's food, so the day's total sits beside the per-meal amount.", "// The quantity is the whole day's, so the day's total sits beside the per-meal amount.");

const EN = "src/lib/i18n/dictionaries/en.ts";
sub(EN, `servingsHint: "A serving is one day's food. How many servings does a dog of each size get in a day? A dog's own portion setting still applies on top.",`,
  `servingsHint: "Enter the total servings for the whole day, not for each meal. For example, one serving at each of two meals is 2. A dog's own portion setting still applies on top.",
        perMeal: (size: string, day: string, meal: string) => \`\${size}: \${day} a day, which is \${meal} at each of 2 meals\`,`);
sub(EN, "Amounts are exact sums, shown to up to three decimals.", "Amounts are rounded up: a zone's total to a whole number, one dog or enclosure to one decimal place, grams always whole.");

const TH = "src/lib/i18n/dictionaries/th.ts";
sub(TH, `servingsHint: "1 เสิร์ฟคืออาหารของ 1 วัน สัตว์แต่ละขนาดได้กี่เสิร์ฟต่อวัน การตั้งค่าสัดส่วนของสัตว์แต่ละตัวยังคงคูณเพิ่มอีกชั้น",`,
  `servingsHint: "ใส่จำนวนเสิร์ฟรวมของทั้งวัน ไม่ใช่ต่อมื้อ เช่น มื้อละ 1 เสิร์ฟ 2 มื้อ คือ 2 การตั้งค่าสัดส่วนของสัตว์แต่ละตัวยังคงคูณเพิ่มอีกชั้น",
        perMeal: (size: string, day: string, meal: string) => \`\${size}: วันละ \${day} คือมื้อละ \${meal} (วันละ 2 มื้อ)\`,`);
sub(TH, "ปริมาณเป็นผลรวมที่แม่นยำ แสดงทศนิยมไม่เกินสามตำแหน่ง", "ปริมาณปัดขึ้น: ยอดรวมของโซนเป็นจำนวนเต็ม ของสุนัขหนึ่งตัวหรือหนึ่งคอกเป็นทศนิยมหนึ่งตำแหน่ง หน่วยกรัมเป็นจำนวนเต็มเสมอ");

const LO = "src/lib/i18n/dictionaries/lo-areas/admin1.ts";
const lo = fs.readFileSync(LO, "utf8");
const next = lo.replace(/  "admin\.diets\.book\.servingsHint": ".*",/, () =>
  `  "admin.diets.book.servingsHint": "ປ້ອນຈຳນວນສ່ວນລວມຂອງໝົດມື້, ບໍ່ແມ່ນຕໍ່ຄາບ. ຕົວຢ່າງ, ຄາບລະ 1 ສ່ວນ ສອງຄາບ ແມ່ນ 2. ການຕັ້ງປະລິມານຂອງໝາແຕ່ລະໂຕຍັງໃຊ້ເພີ່ມເທິງນີ້.",
  "admin.diets.book.perMeal": (size: string, day: string, meal: string) => \`\${size}: \${day} ຕໍ່ມື້, ຄືຄາບລະ \${meal} (ມື້ລະ 2 ຄາບ)\`,`);
if (next === lo) throw new Error("lo hint missing");
fs.writeFileSync(LO, next);
sub("src/lib/i18n/dictionaries/lo-areas/management.ts", "ປະລິມານເປັນຍອດລວມທີ່ແນ່ນອນ, ສະແດງເຖິງສາມຕຳແໜ່ງທົດສະນິຍົມ.", "ປະລິມານປັດຂຶ້ນ: ຍອດລວມຂອງເຂດເປັນຈຳນວນເຕັມ, ຂອງໝາໜຶ່ງໂຕ ຫຼື ຄອກໜຶ່ງ ເປັນທົດສະນິຍົມໜຶ່ງຕຳແໜ່ງ, ຫົວໜ່ວຍກຣາມເປັນຈຳນວນເຕັມສະເໝີ.");

sub("src/app/admin/diets/RecipeDetail.tsx",
  `      {message && <p className={message.ok ? "text-sm text-muted" : "text-sm text-danger"}>{message.text}</p>}
      <div>
        <ActionButton icon={ACTION_ICONS.save}`,
  `      {/* Halved as typed, so a per-meal number or a slipped digit shows before Save. */}
      <ul className="flex flex-col gap-1 text-sm text-muted">
        {SIZES.map((size) => {
          const day = Number(fields[size]);
          if (!fields[size].trim() || !Number.isFinite(day) || day < 0) return null;
          return <li key={size}>{b.perMeal(labels[size], formatAmount(day), formatAmount(day / 2))}</li>;
        })}
      </ul>
      {message && <p className={message.ok ? "text-sm text-muted" : "text-sm text-danger"}>{message.text}</p>}
      <div>
        <ActionButton icon={ACTION_ICONS.save}`);

const MAN = "src/lib/manual/en.ts";
sub(MAN, "and a serving is one day's food. Under the list, Servings by size says how many servings a small, medium and large animal gets in a day (1, 1.5 and 2 to start with; change them for a diet that needs it, then tap Save servings).",
  "and under the list, Servings by size says how many servings a small, medium and large animal gets in a whole day, not at each meal (1, 1.5 and 2 to start with; one serving at each of two meals is 2). Change them for a diet that needs it, then tap Save servings; under the boxes you see what each size works out to per meal when fed twice a day.");
sub(MAN, "Amounts are added up exactly and only rounded for display, so a zone's total can show a fraction such as 1.125 cups.",
  "Amounts are added up exactly and then rounded up for display: a zone's total to the next whole number (one decimal place if it is under 1), and one animal's plate and the By enclosure figures to one decimal place. Grams are always whole numbers.");

sub("src/lib/releases.ts", "export const unreleased: ReleaseNote[] = [\n", `export const unreleased: ReleaseNote[] = [
  { text: "Food amounts on the Feeding list and Feed Special Diets are now rounded up to amounts you can measure: whole numbers for a zone's total, one decimal place for a single animal or an enclosure, and grams always whole.", cards: ["view_medical", "medical_records", "record_vet_care"] },
  { text: "Servings by size on a diet now asks for the total servings for the whole day, and shows what each size gets per meal as you type.", cards: ["diet_settings"] },
`);

fs.appendFileSync("src/lib/diets/servings.test.mjs", `
test("a zone total rounds up to a whole number, and an exact 7 stays 7", () => {
  assert.equal(roundUpTotal(6.2, "cup"), "7");
  assert.equal(roundUpTotal(684.3, "g"), "685");
  let sum = 0;
  for (let i = 0; i < 70; i++) sum += 0.1; // 6.999999999999991
  assert.equal(roundUpTotal(sum, "cup"), "7");
  assert.equal(roundUpTotal(0.1 * 70, "cup"), "7"); // 7.000000000000001
});
test("a zone total under 1 keeps one decimal; grams stay whole", () => {
  assert.equal(roundUpTotal(0.375, "cup"), "0.4");
  assert.equal(roundUpTotal(0.96, "cup"), "1");
  assert.equal(roundUpTotal(0.5, "g"), "1");
});
test("one dog rounds up to one decimal, grams whole", () => {
  assert.equal(roundUpSmall(0.1875, "cup"), "0.2");
  assert.equal(roundUpSmall(0.375, ""), "0.4");
  assert.equal(roundUpSmall(18.75, "g"), "19");
  assert.equal(roundUpSmall(0.1 + 0.2, "cup"), "0.3");
  assert.equal(roundUpSmall(2, "cup"), "2");
});
`);
sub("src/lib/diets/servings.test.mjs", "formatAmount } from \"./servings.ts\";", "formatAmount, roundUpSmall, roundUpTotal } from \"./servings.ts\";");
