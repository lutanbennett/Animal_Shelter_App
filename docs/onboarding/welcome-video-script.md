# Welcome video: script for approval (#wlcme t2)

**The Thai in this file has not been read by a Thai speaker.** Someone who reads Thai should check it before anything is recorded or captioned.

**Status:** approved by Lutan and recorded on 2026-12-28 by `scripts/welcome-video.mjs` (#wlcme t3). The script reads the caption tables and each scene's length from this file, so change the words here and record again. The captions it wrote are `welcome-video.en.vtt` and `welcome-video.th.vtt` beside this file; the video is not in the repository.

- **Length:** about three minutes, about 375 English words. Captions in English and Thai, no voice to start with (as the backlog item says).
- **Who it is for:** the new Admin of a shelter.
- **Example shelter (invented):** Green Field Animal Home, with a zone called "North Yard", an enclosure called "N1" and one sample login, `sample.person@example.com`. No real animals or people appear on screen.
- **Order of steps:** the five essential steps in `src/lib/onboarding/steps.ts`: who can do what, your people, Google Drive, zones, enclosures. This matches the backlog task. Google Calendar is in the same list but is optional, so it gets one line.
- **Screens are recorded on a computer**, because the zone and enclosure pages ask for a larger screen.
- **Screen words** (buttons and titles) are copied from the app, so the captions match what is on screen.

## Scene 1: Welcome (about 15 seconds)

**Screen:** Home, `/home`, showing the **Getting started** panel.

| English | ไทย |
|---|---|
| Welcome. This short video helps you set up your shelter. | ยินดีต้อนรับ วิดีโอสั้นนี้จะช่วยคุณตั้งค่าศูนย์พักพิงของคุณ |
| On your Home page, **Getting started** shows how far you are and what to do next. | ที่หน้าหลัก ส่วน **เริ่มต้นใช้งาน** จะบอกว่าคุณทำไปถึงไหนแล้ว และต้องทำอะไรต่อ |

## Scene 2: The set-up list (about 25 seconds)

**Screen:** press **See all set-up steps**: Settings → Set up your shelter, `/admin/setup`.

| English | ไทย |
|---|---|
| This is the full list. There are five essential steps. A tick means a step is done. | นี่คือรายการทั้งหมด มีขั้นตอนจำเป็นห้าขั้นตอน เครื่องหมายถูกหมายถึงทำเสร็จแล้ว |
| An arrow marks the next one. Press its link to go straight there. | ลูกศรชี้ขั้นตอนถัดไป กดลิงก์เพื่อไปที่หน้านั้นได้เลย |
| You can stop at any time and come back. The list works out what is done from what you have entered. | คุณหยุดเมื่อไรก็ได้แล้วกลับมาทำต่อ รายการจะดูจากข้อมูลที่คุณกรอกแล้วว่าอะไรเสร็จ |

## Scene 3: Who can do what (about 40 seconds)

**Screen:** Settings → Who does what, `/admin/who-does-what`. Show one card being tapped, then added.

| English | ไทย |
|---|---|
| Step one: decide who can do what. | ขั้นตอนที่หนึ่ง กำหนดว่าใครทำอะไรได้ |
| Access comes from **cards**. Each card is one job, such as viewing residents or booking clinic visits. It puts a tile on a person's home screen and lets them use it. | สิทธิ์มาจาก **บัตรสิทธิ์** บัตรแต่ละใบคืองานหนึ่งอย่าง เช่น ดูข้อมูลสัตว์ หรือจองนัดสัตวแพทย์ บัตรจะวางไทล์บนหน้าแรกของผู้ใช้และให้เขาใช้งานได้ |
| You group cards into a role, and give the role any name you like. A role with no cards can do nothing. | คุณรวมบัตรไว้เป็น "บทบาท" และตั้งชื่อบทบาทได้ตามต้องการ บทบาทที่ไม่มีบัตรจะทำอะไรไม่ได้เลย |
| Tap a card to see exactly what it gives. Then add it. | แตะบัตรเพื่อดูว่าให้อะไรบ้าง แล้วกดเพิ่ม |
| You, the Admin, can always do everything. | คุณซึ่งเป็นผู้ดูแลระบบทำได้ทุกอย่างเสมอ |
| Changing access asks for a code from an authenticator app on your phone. | การเปลี่ยนสิทธิ์ต้องใช้รหัสจากแอปยืนยันตัวตนในโทรศัพท์ของคุณ |

## Scene 4: Add your people (about 30 seconds)

**Screen:** Settings → Security, `/admin/security` (after the authenticator code). Create the sample login.

| English | ไทย |
|---|---|
| Step two: add your people. | ขั้นตอนที่สอง เพิ่มผู้ใช้ |
| Enter each person's email, choose their role, and press **Create user**. | กรอกอีเมลของแต่ละคน เลือกบทบาท แล้วกด **สร้างผู้ใช้** |
| A temporary password appears once. Pass it on. If they sign in with Google, they can ignore it. | รหัสผ่านชั่วคราวจะแสดงครั้งเดียว ให้ส่งต่อให้เขา ถ้าเขาเข้าสู่ระบบด้วย Google ก็ไม่ต้องใช้รหัสนี้ |
| If someone signed in before you added them, you will see their request here to approve. | ถ้ามีคนเข้าสู่ระบบก่อนที่คุณจะเพิ่มเขา คำขอของเขาจะอยู่ที่นี่ให้คุณอนุมัติ |

## Scene 5: Connect Google Drive (about 25 seconds)

**Screen:** Settings → Google connection, `/admin/google-connection`. Show the **Connect** button beside photo storage. Do not show a real Google sign-in or account.

| English | ไทย |
|---|---|
| Step three: connect Google Drive. Photos and documents are stored in your shelter's own Google account. | ขั้นตอนที่สาม เชื่อมต่อ Google Drive รูปและเอกสารจะเก็บไว้ในบัญชี Google ของศูนย์คุณเอง |
| Press **Connect**, sign in to Google and say yes. The app can only see files it makes itself. | กด **เชื่อมต่อ** เข้าสู่ระบบ Google แล้วกดอนุญาต แอปจะมองเห็นเฉพาะไฟล์ที่แอปสร้างขึ้นเอง |
| If you want vet visits in a calendar, you can connect Google Calendar here too. | ถ้าต้องการให้นัดสัตวแพทย์ขึ้นในปฏิทิน ก็เชื่อมต่อ Google Calendar ได้ที่หน้านี้ |

## Scene 6: Add zones (about 20 seconds)

**Screen:** Settings → Zones, `/admin/zones`. Add "North Yard".

| English | ไทย |
|---|---|
| Step four: add your zones. A zone is an area of your shelter, such as a yard or a building. | ขั้นตอนที่สี่ เพิ่มโซน โซนคือพื้นที่ในศูนย์ของคุณ เช่น ลาน หรืออาคาร |
| Type a name, leave **Internal** ticked, and press **Add zone**. | พิมพ์ชื่อ ปล่อยให้ช่อง **ภายใน** ถูกติ๊กไว้ แล้วกด **เพิ่มโซน** |

## Scene 7: Add enclosures (about 20 seconds)

**Screen:** Settings → Enclosures, `/admin/enclosures`. Add "N1" in "North Yard".

| English | ไทย |
|---|---|
| Step five: add your enclosures. This is where each animal sleeps. | ขั้นตอนที่ห้า เพิ่มกรง คือที่นอนของสัตว์แต่ละตัว |
| Type a name, choose its zone, and press **Add enclosure**. | พิมพ์ชื่อ เลือกโซน แล้วกด **เพิ่มกรง** |
| With many zones or enclosures, you can upload a spreadsheet instead, from the set-up list. | ถ้ามีหลายโซนหรือหลายกรง คุณอัปโหลดสเปรดชีตแทนได้จากรายการตั้งค่า |

## Scene 8: Where to find help (about 25 seconds)

**Screen:** open the account menu at the top, press **User manual** (`/manual`), then return to Home, `/home`.

| English | ไทย |
|---|---|
| That is the basics. Next you can add your animals and your contacts from the same list. | ขั้นพื้นฐานมีเท่านี้ ต่อไปคุณเพิ่มข้อมูลสัตว์และผู้ติดต่อได้จากรายการเดียวกัน |
| For help, open the menu at the top and choose **User manual**. It explains each page. It is in English for now. | ถ้าต้องการความช่วยเหลือ เปิดเมนูด้านบนแล้วเลือก **คู่มือการใช้งาน** ซึ่งอธิบายแต่ละหน้า ตอนนี้มีเฉพาะภาษาอังกฤษ |
| Your shelter's name, languages and website settings are changed by CooperJaidee. Just ask us. | ชื่อศูนย์ ภาษา และการตั้งค่าเว็บไซต์ของคุณ CooperJaidee เป็นผู้เปลี่ยนให้ แจ้งเราได้เลย |
| Welcome, and thank you for looking after the animals. | ยินดีต้อนรับ และขอบคุณที่ดูแลสัตว์ทุกตัว |

## Notes for recording (t3)

- The **Getting started** panel disappears once the five essential steps are done, so record scene 1 first, before setting anything up.
- Scenes 3 and 4 need an authenticator code during recording.
- The set-up page can also create a suggested set of roles with one button. The script leaves it out, so that the viewer learns cards first.
- The app's Thai uses two words for "card" (`การ์ด` on the set-up page, `บัตรสิทธิ์` on Who does what). This script uses `บัตรสิทธิ์`, to match the screen it is shown with.
