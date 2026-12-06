/*
 * The adopter invitation (#adsgn, option (b)): what the mail says. Pure, so it can be tested; src/lib/adopter/invite.ts sends it
 * on the shared layout (src/lib/mail-layout.ts) under the shelter's own name. Thai and English in one mail, as auth-mail.ts does.
 * It says what the page is for, that it shows only the person's own animals, and WHICH ADDRESS to sign in with: the match is on
 * the contact's email column, so a different address finds no animals.
 */
export type AdopterInviteContent = {
  subject: string;
  title: string;
  blocks: { kind: "p"; text: string; bold?: boolean }[];
  button: { label: string; url: string };
  footer: string;
};

export function adopterInviteMail(email: string, link: string, fostered: boolean): AdopterInviteContent {
  const th = fostered
    ? "ศูนย์เปิดหน้าเว็บให้คุณส่งข่าวคราวและรูปของสัตว์ที่คุณอุปถัมภ์ชั่วคราว"
    : "ศูนย์เปิดหน้าเว็บให้คุณส่งข่าวคราวและรูปของสัตว์ที่คุณรับเลี้ยง";
  const en = fostered
    ? "The shelter has opened a page where you can send news and photos of the animal you are fostering."
    : "The shelter has opened a page where you can send news and photos of the animal you adopted.";
  return {
    subject: "Send news about your animal · ส่งข่าวสัตว์ของคุณ",
    title: "Welcome · ยินดีต้อนรับ",
    blocks: [
      { kind: "p", text: th },
      { kind: "p", text: en },
      { kind: "p", text: `หน้านี้แสดงเฉพาะสัตว์ของคุณเท่านั้น และข่าวทุกชิ้นจะได้รับการตรวจโดยเจ้าหน้าที่ก่อนเผยแพร่ · The page shows only your own animals, and staff check everything before it is published.` },
      { kind: "p", text: `โปรดเข้าสู่ระบบด้วยอีเมลนี้เท่านั้น · Please sign in with this address only: ${email}`, bold: true },
    ],
    button: { label: "Open the page · เปิดหน้านี้", url: link },
    footer:
      "The button works once, for one hour. After that, go to the shelter's website, press Staff & adopter login, and sign in with Google using the address above. · ปุ่มใช้ได้ครั้งเดียวภายในหนึ่งชั่วโมง หลังจากนั้นให้เข้าเว็บไซต์ของศูนย์ กด Staff & adopter login แล้วเข้าสู่ระบบด้วย Google โดยใช้อีเมลด้านบน",
  };
}
