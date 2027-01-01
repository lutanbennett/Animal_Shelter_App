import en, { type Dictionary } from "./en";
import { loFlat, loFns } from "./lo-areas";
import { resolvePath } from "./lo-areas/resolve";

// LAO (#mulng t10, finished by t13 on 2026-12-27). A MACHINE DRAFT: no Lao speaker has read it. This file holds the
// common controls, the header, the navigation, the hub titles and Log Weight; every other phrase is in lo-areas/, as
// flat dotted paths. Since 2026-12-27 every phrase and every function in en.ts has Lao. A phrase added to en.ts later
// and not written here still falls back to the English text, so a screen never shows a missing key.
type DeepPartial<T> = T extends (...a: never[]) => unknown ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

function overlay<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (over === undefined || over === null) return base;
  // An array stays an array: a flat path names an entry by its number (privacy.sections.0.heading).
  if (typeof base !== "object" || base === null || typeof over !== "object") return over as T;
  const out = (Array.isArray(base) ? [...base] : { ...(base as Record<string, unknown>) }) as Record<string, unknown>;
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    out[k] = overlay((base as Record<string, unknown>)[k], v as never);
  }
  return out as T;
}

const lo: DeepPartial<Dictionary> = {
  common: {
    opensInNewTab: "ເປີດໃນແຖບໃໝ່",
    yes: "ແມ່ນ",
    no: "ບໍ່",
    save: "ບັນທຶກ",
    saveChanges: "ບັນທຶກການປ່ຽນແປງ",
    saving: "ກຳລັງບັນທຶກ...",
    areYouSure: "ແນ່ໃຈບໍ?",
    otherLanguages: "ພາສາອື່ນ",
    otherLanguagesFilled: "ພາສາອື່ນ (ຕື່ມແລ້ວ)",
    confirm: "ຢືນຢັນ",
    piLost: "ອອບລາຍ, ອ່ານໄດ້ຢ່າງດຽວ. ຕິດຕໍ່ເຊີບເວີຂອງສູນພັກພິງບໍ່ໄດ້, ຈຶ່ງບັນທຶກບໍ່ໄດ້.",
    piLostUnsent: "ການບັນທຶກຄັ້ງລ່າສຸດຍັງບໍ່ໄດ້ຖືກສົ່ງ. ກະລຸນາຈົດສິ່ງທີ່ພິມໄວ້, ແລ້ວໂຫຼດໜ້າຄືນເມື່ອເຊື່ອມຕໍ່ໄດ້ ແລະ ປ້ອນອີກຄັ້ງ.",
    piLostUnknown: "ການປ່ຽນແປງຄັ້ງລ່າສຸດອາດຍັງບໍ່ໄດ້ບັນທຶກ. ກະລຸນາກວດເບິ່ງຫຼັງໂຫຼດໜ້າຄືນ.",
    piLostReload: "ເຊື່ອມຕໍ່ໄດ້ແລ້ວ. ໂຫຼດໜ້າຄືນ",
    cancel: "ຍົກເລີກ",
    edit: "ແກ້ໄຂ",
    delete: "ລຶບ",
    remove: "ເອົາອອກ",
    retry: "ລອງໃໝ່",
    dismiss: "ປິດ",
    close: "ປິດ",
    scrollBack: "ເລື່ອນກັບຄືນ",
    scrollForward: "ເລື່ອນໄປໜ້າ",
    creating: "ກຳລັງສ້າງ...",
    uploading: "ກຳລັງອັບໂຫລດ...",
    loading: "ກຳລັງໂຫລດ…",
    add: "ເພີ່ມ",
    addMore: "ເພີ່ມອີກ",
    change: "ປ່ຽນ",
    clearDate: "ລ້າງ",
    openCalendar: "ເປີດປະຕິທິນ",
    timeField: "ເວລາ, 24 ຊົ່ວໂມງ",
    done: "ສຳເລັດ",
    saved: "ບັນທຶກແລ້ວ.",
    failedToSave: "ບັນທຶກບໍ່ສຳເລັດ.",
    failedToDelete: "ລຶບບໍ່ສຳເລັດ.",
    failedToRemove: "ເອົາອອກບໍ່ສຳເລັດ.",
    failedToReorder: "ຈັດລຳດັບໃໝ່ບໍ່ສຳເລັດ.",
    notAllowedToDeleteFile: "ທ່ານບໍ່ມີສິດລຶບໄຟລ໌ນີ້.",
    alreadyExists: "ມີສິ່ງນັ້ນຢູ່ແລ້ວ.",
    notAllowed: "ທ່ານບໍ່ມີສິດເຮັດສິ່ງນັ້ນ.",
    system: "(ລະບົບ)",
    name: "ຊື່",
    notes: "ໝາຍເຫດ",
    zone: "ເຂດ",
    enclosure: "ຄອກ",
    status: "ສະຖານະ",
  },
  header: {
    signOut: "ອອກຈາກລະບົບ",
    accountMenu: "ເມນູບັນຊີ",
    signedInAs: "ເຂົ້າລະບົບເປັນ",
    yourProfile: "ຊື່ ແລະ ລະຫັດຜ່ານຂອງທ່ານ",
    theme: { label: "ສີ", dark: "ມືດ", light: "ສະຫວ່າງ", contrast: "ຄວາມຕັດກັນສູງ", magenta: "ມາເຈນຕາ" },
  },
  nav: {
    my: "ວຽກຂອງຂ້ອຍ",
    vetVisits: "ການພົບສັດຕະວະແພດ",
    appointments: "ການນັດໝາຍ",
    residents: "ສັດທີ່ພັກອາໄສ",
    settings: "ການຕັ້ງຄ່າ",
    management: "ການຈັດການ",
    shelterOperations: "ການດຳເນີນງານ",
    dashboard: "ແຜງຄວບຄຸມ",
    website: "ເວັບໄຊ",
    security: "ຄວາມປອດໄພ",
    systemStatus: "ສະຖານະລະບົບ",
    recentChanges: "ການປ່ຽນແປງຫຼ້າສຸດ",
    whoDoesWhat: "ໃຜເຮັດຫຍັງ",
    enclosures: "ຄອກ",
    maintenance: "ການບຳລຸງຮັກສາ",
    deliveries: "ການຈັດສົ່ງ",
    projects: "ໂຄງການ",
    zones: "ເຂດ",
    units: "ໜ່ວຍ",
    vets: "ຄລີນິກ",
    medications: "ຢາ",
    medicationList: "ລາຍການຢາ",
    feedingList: "ລາຍການໃຫ້ອາຫານ",
    diets: "ອາຫານສະເພາະ",
    cashflow: "ກະແສເງິນສົດ",
    expenses: "ລາຍຈ່າຍ",
    files: "ໄຟລ໌",
    purchasing: "ການຈັດຊື້",
    translations: "ການແປ",
    contacts: "ລາຍຊື່ຜູ້ຕິດຕໍ່",
    suppliers: "ຜູ້ສະໜອງ",
    donations: "ເງິນບໍລິຈາກ",
    events: "ກິດຈະກຳລະດົມທຶນ",
    manual: "ຄູ່ມືຜູ້ໃຊ້",
    releaseNotes: "ບັນທຶກການອອກເວີຊັນ",
    publicSite: "ເວັບໄຊສາທາລະນະ",
    changePassword: "ປ່ຽນລະຫັດຜ່ານ",
    menu: "ເມນູ",
    openMenu: "ເປີດເມນູ",
    closeMenu: "ປິດເມນູ",
    home: "ໜ້າຫຼັກ",
    residentCare: "ການດູແລສັດ",
    subjects: {
      residents: "ສັດທີ່ພັກອາໄສ",
      money: "ເງິນ",
      place: "ສະຖານທີ່ ແລະ ສິ່ງຂອງ",
      people: "ຜູ້ຄົນ",
      publicFace: "ໜ້າຕາສາທາລະນະ",
      shelter: "ສູນພັກອາໄສ",
    },
  },
  hubs: {
    newPage: "ໃໝ່",
    residents: { title: "ສັດທີ່ພັກອາໄສ" },
    medical: { title: "ການແພດ" },
    money: { title: "ເງິນ" },
    place: { title: "ສະຖານທີ່ ແລະ ສິ່ງຂອງ" },
    people: { title: "ຜູ້ຄົນ" },
    publicFace: { title: "ໜ້າຕາສາທາລະນະ" },
    shelter: { title: "ສູນພັກອາໄສ" },
    bills: { title: "ໃບບິນ" },
  },
  weight: {
    pageTitle: "ບັນທຶກນ້ຳໜັກ",
    pageSubtitle:
      "ບັນທຶກນ້ຳໜັກຂອງສັດໂຕນີ້. ທຸກຄັ້ງທີ່ຊັ່ງຈະສ້າງແນວໂນ້ມໃນແຖບນ້ຳໜັກ, ສະນັ້ນໃຫ້ຊັ່ງຕອນຮັບເຂົ້າ, ທຸກຄັ້ງທີ່ໄປຄລີນິກ ແລະ ທຸກຄັ້ງທີ່ສະພາບປ່ຽນ.",
    noResidentSelected: "ເປີດໜ້ານີ້ຈາກແຖບນ້ຳໜັກຂອງສັດ ຫຼື ຈາກການໄປຄລີນິກ ເພື່ອໃຫ້ບັນທຶກໃສ່ສັດໂຕທີ່ຖືກຕ້ອງ.",
    residentNotFound: "ບໍ່ພົບສັດໂຕນີ້.",
    couldntLoadVetAppointments: "ໂຫລດການໄປຄລີນິກບໍ່ໄດ້",
    weightKg: "ນ້ຳໜັກ",
    dateWeighed: "ວັນທີ່ຊັ່ງ",
    linkedVisit: "ການໄປຄລີນິກທີ່ເຊື່ອມໂຍງ",
    noLinkedVisit: "ບໍ່ເຊື່ອມໂຍງການໄປຄລີນິກ — ຊັ່ງທີ່ສູນ",
    notes: "ໝາຍເຫດ",
    notesPlaceholder: "ບໍ່ບັງຄັບ — ເຊັ່ນ ກ່ອນ ຫຼື ຫຼັງໃຫ້ອາຫານ, ເຄື່ອງຊັ່ງທີ່ໃຊ້, ສະພາບຮ່າງກາຍ.",
    saving: "ກຳລັງບັນທຶກ...",
    saveButton: "ບັນທຶກນ້ຳໜັກ",
    editPageTitle: "ແກ້ໄຂນ້ຳໜັກ",
    readingNotFound: "ບໍ່ພົບການຊັ່ງນ້ຳໜັກນີ້.",
    saveChanges: "ບັນທຶກການປ່ຽນແປງ",
    sameDay: { editThat: "ແກ້ໄຂການຊັ່ງນັ້ນ", replaceButton: "ແກ້ນ້ຳໜັກຂອງມື້ນັ້ນ" },
    stats: { latest: "ຫຼ້າສຸດ", sincePrevious: "ຕັ້ງແຕ່ຄັ້ງກ່ອນ", sinceFirst: "ຕັ້ງແຕ່ການຊັ່ງຄັ້ງທຳອິດ" },
    errors: {
      missingResident: "ບໍ່ມີສັດ.",
      enterDate: "ໃສ່ວັນທີ່ຊັ່ງ.",
      invalidDate: "ວັນທີ່ບໍ່ຖືກຕ້ອງ.",
      dateInFuture: "ວັນທີ່ຊັ່ງຢູ່ໃນອະນາຄົດບໍ່ໄດ້.",
      enterWeight: "ໃສ່ນ້ຳໜັກ.",
      weightPositive: "ນ້ຳໜັກຕ້ອງຫຼາຍກວ່າ 0 ກິໂລ.",
    },
  },
};

function unflatten(flat: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, text] of Object.entries(flat)) {
    const parts = resolvePath(en, path);
    if (!parts) continue;
    let node = out;
    for (const p of parts.slice(0, -1)) node = (node[p] ??= {}) as Record<string, unknown>;
    node[parts[parts.length - 1]] = text;
  }
  return out;
}

export default overlay(overlay(en, lo as DeepPartial<typeof en>), unflatten({ ...loFlat, ...loFns }) as DeepPartial<typeof en>) as Dictionary;
