// #phfst t1: a small picture asks for a small copy. Without a width the photo route sends the full-size original
// (a phone photo of several MB) to draw a thumbnail, and nothing fails: it is only slow.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { smallPhotoUrl } from "./google/drive-client.ts";

// file -> how many calls may stay without a width, because a tap or a download opens the original there.
const FILES = {
  "app/admin/shop/ShopLinksEditor.tsx": 0,
  "app/admin/website/FeaturedResident.tsx": 0,
  "app/admin/website/GalleryPhotos.tsx": 0,
  "app/admin/website/HeroPhoto.tsx": 0,
  "app/admin/website/PagePhotoCard.tsx": 0,
  "app/admin/website/PublishedProjects.tsx": 0,
  "app/contacts/[id]/ContactHub.tsx": 0,
  "app/enclosures/[id]/EnclosureHub.tsx": 0,
  "app/management/campaigns/AppealPhotosEditor.tsx": 0,
  "app/management/events/EventPhotos.tsx": 0,
  "app/projects/FolderGrid.tsx": 0,
  "app/residents/[id]/ResidentHub.tsx": 0,
  "app/residents/[id]/edit/EditResidentForm.tsx": 0,
  "components/assistant/AssistantAnswers.tsx": 0,
  "components/assistant/AssistantCards.tsx": 0,
  "components/assistant/ResidentCandidates.tsx": 0,
  // `const url = driveImageUrl(id)` is the link to the original; the <img> beside it asks for its own copy.
  "app/projects/[id]/PhotoSection.tsx": 1,
  "app/maintenance/[id]/MaintenanceJobView.tsx": 1,
  "components/BloodTestList.tsx": 1,
  "components/ProcedureList.tsx": 1,
};

const source = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

for (const [file, originals] of Object.entries(FILES)) {
  test(`${file} asks for small copies`, () => {
    const text = source(file);
    const bare = text.match(/driveImageUrl\([^(),]*\)/g) ?? [];
    assert.equal(bare.length, originals, `calls with no width: ${bare.join(" ")}`);
    assert.doesNotMatch(text, /<img\s[^>]*src=\{url\}/, "a tile draws the original");
  });
}

test("the product site's pictures ask for a width", () => {
  for (const file of ["app/platform/about/page.tsx", "app/platform/cooper/page.tsx", "app/platform/features/[slug]/page.tsx"]) {
    assert.match(source(file), /productImageUrl\(\w+, 800\)/, file);
  }
  assert.match(source("lib/site/product-content.ts"), /\/platform\/photo\/\$\{fileId\}\?w=\$\{width\}/);
});

test("a bill's thumbnails ask for a small copy, and nothing else is rewritten", () => {
  assert.equal(source("components/BillPhotosSection.tsx").match(/src=\{smallPhotoUrl\(ph\.url, 160\)\}/g)?.length, 2);
  assert.equal(smallPhotoUrl("/api/photos/abc", 160), "/api/photos/abc?w=160");
  for (const other of ["blob:x", "/api/uploads/abc", "/api/photos/abc?w=400", "/api/photos/shelter/abc"]) {
    assert.equal(smallPhotoUrl(other, 160), other);
  }
});

test("the edit page asks for the choice of pictures only when the popup opens", () => {
  const form = source("app/residents/[id]/edit/EditResidentForm.tsx");
  const popup = form.slice(form.indexOf("<Sheet "), form.indexOf("</Sheet>"));
  assert.match(popup, /open=\{choosing\}/);
  assert.match(popup, /pictures\.map\(/);
  assert.equal(form.match(/pictures\.map\(/g)?.length, 1, "the grid is drawn in the popup and nowhere else");
});
