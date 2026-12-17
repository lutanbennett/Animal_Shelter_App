// The standard sample set a trial shelter starts with (#sndpt). Written once, by hand, for the purpose.
// NO REAL ANIMAL'S RECORD OR PHOTOGRAPH IS USED: every name, story and figure here is invented, and there are no photos.
// What it is for: a trial shelter that opens onto an empty system demonstrates nothing, so this gives a visitor animals to
// open, a medical history to read, people to contact and donations to see, across the main screens.
// Physical rows (one zone, three enclosures) are sample too: a wipe of the sample KEEPS them and lists them for the shelter
// to rename or remove, because a real animal may by then be housed in one (the keep-and-clear line, keep-and-clear.mjs).

export const SAMPLE_ZONE = { name: "Sample yard", name_th: "ลานตัวอย่าง" };
export const SAMPLE_ENCLOSURES = [
  { ref: "kennels", name: "Sample kennels", capacity: 6 },
  { ref: "cattery", name: "Sample cattery", capacity: 8 },
  { ref: "quiet", name: "Sample quiet room", capacity: 2 },
];

// days: how many days before seeding the animal arrived. weights: [days ago, kg].
export const SAMPLE_RESIDENTS = [
  { ref: "mango", name: "Mango", species: "Dog", breed: "Thai Ridgeback mix", sex: "Female", age: 3, size: "Medium", energy: "High",
    dogs: "Yes", cats: "No", kids: "Yes", colour: "Tan", desexed: true, encl: "kennels", days: 140, ready: true,
    bio: "Mango was found near a market as a young dog and has grown into a bright, busy girl who loves a long walk.",
    hook: "A walking buddy with endless enthusiasm.", home: "An active home with a secure garden.",
    weights: [[120, 14.2], [60, 15.8], [10, 16.4]] },
  { ref: "noodle", name: "Noodle", species: "Dog", breed: "Mixed breed", sex: "Male", age: 7, size: "Large", energy: "Low",
    dogs: "Yes", cats: "Yes", kids: "Yes", colour: "Black and white", desexed: true, encl: "kennels", days: 400, ready: true,
    bio: "Noodle is a gentle older boy who prefers a soft bed to a long run. He is easy with other dogs and patient with people.",
    hook: "A calm companion for a quiet home.", home: "A relaxed home; he is happy to be the only dog or one of several.",
    weights: [[300, 24.0], [90, 23.1], [20, 22.7]] },
  { ref: "pepper", name: "Pepper", species: "Dog", breed: "Mixed breed", sex: "Female", age: 1, size: "Small", energy: "Medium",
    dogs: "Unknown", cats: "Unknown", kids: "Unknown", colour: "Brindle", desexed: false, encl: "quiet", days: 12, ready: false,
    bio: "Pepper arrived recently and is settling in. She is shy at first and warms up with treats and time.",
    weights: [[12, 6.1], [2, 6.6]] },
  { ref: "biscuit", name: "Biscuit", species: "Dog", breed: "Mixed breed", sex: "Male", age: 4, size: "Medium", energy: "Medium",
    dogs: "No", cats: "No", kids: "Yes", colour: "Ginger", desexed: true, encl: "kennels", days: 220, ready: true,
    bio: "Biscuit is affectionate with people and prefers to be the only animal at home.",
    hook: "Devoted to his people.", home: "A home with no other pets.",
    weights: [[200, 17.5], [30, 18.2]] },
  { ref: "luna", name: "Luna", species: "Cat", breed: "Domestic shorthair", sex: "Female", age: 2, size: "Small", energy: "Medium",
    dogs: "Unknown", cats: "Yes", kids: "Yes", colour: "Grey tabby", desexed: true, encl: "cattery", days: 90, ready: true,
    bio: "Luna is a curious, chatty cat who likes a sunny window and a lap in the evening.",
    hook: "A sociable cat who will follow you around.", home: "Any loving indoor home.",
    weights: [[80, 3.4], [15, 3.7]] },
  { ref: "tofu", name: "Tofu", species: "Cat", breed: "Domestic shorthair", sex: "Male", age: 9, size: "Small", energy: "Low",
    dogs: "No", cats: "Yes", kids: "Unknown", colour: "White", desexed: true, encl: "cattery", days: 600, ready: true,
    bio: "Tofu is a senior gentleman with a kidney diet and a calm nature. He takes a daily tablet without fuss.",
    hook: "A quiet senior looking for a retirement home.", home: "A calm home that can manage a special diet.",
    weights: [[500, 4.9], [180, 4.6], [25, 4.5]] },
  { ref: "sesame", name: "Sesame", species: "Cat", breed: "Domestic longhair", sex: "Female", age: 0.5, size: "Small", energy: "High",
    dogs: "Unknown", cats: "Yes", kids: "Unknown", colour: "Calico", desexed: false, encl: "cattery", days: 25, ready: false,
    bio: "Sesame came in as a kitten and is growing fast. She is due her vaccinations and desexing.",
    weights: [[25, 1.1], [5, 1.6]] },
  { ref: "rocket", name: "Rocket", species: "Dog", breed: "Mixed breed", sex: "Male", age: 2, size: "Large", energy: "High",
    dogs: "Yes", cats: "No", kids: "Unknown", colour: "Brown", desexed: true, encl: "kennels", days: 60, ready: false,
    bio: "Rocket is recovering from a leg injury and is on restricted exercise until his next check.",
    weights: [[60, 21.0], [30, 21.9], [7, 22.4]] },
];

export const SAMPLE_CONTACTS = [
  { ref: "fosterer", name: "Sample Foster Carer", type: "Carer", phone: "080 000 0001", notes: "Fosters puppies and kittens." },
  { ref: "volunteer", name: "Sample Volunteer", type: "Volunteer", phone: "080 000 0002", notes: "Walks dogs on weekend mornings." },
  { ref: "vendor", name: "Sample Pet Supplies", type: "Vendor", phone: "080 000 0003", notes: "Food and cat litter supplier." },
];

// [resident ref, days from seeding (negative = past), reason, status, cost]
// A visit with a cost also gets a sample bill with one vet appointment line naming it (trial_sample_visit_bill), because
// the expense report reads bills only (#bdsln t17).
export const SAMPLE_VISITS = [
  ["rocket", -55, "Leg injury: assessment and X-ray", "completed", 1800],
  ["tofu", -20, "Kidney check and blood test", "completed", 950],
  ["sesame", 5, "First vaccinations", "scheduled", null],
  ["rocket", 14, "Re-check after restricted exercise", "scheduled", null],
];

// [days ago, donor, method, amount note, designation, resident ref]
export const SAMPLE_DONATIONS = [
  [40, "Sample Donor A", "bank_transfer", "Monthly gift", "general", null],
  [21, "Sample Donor B", "promptpay", "For Rocket's vet bills", "resident", "rocket"],
  [9, "Sample Donor C", "cash", "Collection box at the market", "general", null],
  [3, "Sample Pet Supplies", "in_kind", "Two sacks of dog food", "general", null],
];

/** The whole set as one JSON-able object, the shape product_admin_make_trial / trial_seed_sample_core (0468) take. */
export const sampleContent = () => ({
  zone: SAMPLE_ZONE, enclosures: SAMPLE_ENCLOSURES, residents: SAMPLE_RESIDENTS,
  contacts: SAMPLE_CONTACTS, visits: SAMPLE_VISITS, donations: SAMPLE_DONATIONS,
});
