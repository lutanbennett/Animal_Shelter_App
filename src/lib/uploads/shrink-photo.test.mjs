import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAX_SIDE, readExifDate, shrinkPhoto, withExifDate } from "./shrink-photo.ts";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const photo = (size, type = "image/jpeg", name = "dog.jpg", head = JPEG) => {
  const bytes = new Uint8Array(size);
  bytes.set(head);
  return new File([bytes], name, { type, lastModified: 1234 });
};
const drawn = (size, type = "image/jpeg") => async (_file, maxSide) => {
  assert.equal(maxSide, MAX_SIDE);
  const bytes = new Uint8Array(size);
  bytes.set(JPEG);
  return new Blob([bytes], { type });
};

test("an over-size photo is shrunk, keeping its name and file date", async () => {
  const out = await shrinkPhoto(photo(10_000), drawn(1_000));
  assert.equal(out.size, 1_000);
  assert.equal(out.name, "dog.jpg");
  assert.equal(out.lastModified, 1234);
});

test("a failed or no-gain shrink sends the original", async () => {
  const file = photo(10_000);
  const throws = async () => {
    throw new Error("undrawable");
  };
  for (const redraw of [throws, async () => null, drawn(10_000), drawn(20_000), drawn(100, "image/png")]) {
    assert.equal(await shrinkPhoto(file, redraw), file);
  }
});

test("a PDF, a video and a GIF are never redrawn", async () => {
  const redraw = async () => assert.fail("redrawn");
  for (const type of ["application/pdf", "video/mp4", "image/gif", ""]) {
    const file = photo(10_000, type);
    assert.equal(await shrinkPhoto(file, redraw), file);
  }
});

test("the date taken is carried into the shrunk JPEG", async () => {
  const dated = withExifDate(JPEG, "2026:03:05 10:11:12");
  assert.equal(readExifDate(dated), "2026:03:05 10:11:12");
  const out = await shrinkPhoto(photo(10_000, "image/jpeg", "dog.jpg", dated), drawn(1_000));
  assert.equal(readExifDate(new Uint8Array(await out.arrayBuffer())), "2026:03:05 10:11:12");
});

test("a HEIC the browser can draw goes up as a JPEG with a .jpg name", async () => {
  const out = await shrinkPhoto(photo(10_000, "image/heic", "IMG_1.HEIC"), drawn(1_000));
  assert.equal(out.name, "IMG_1.jpg");
  assert.equal(out.type, "image/jpeg");
});

// A bill or medical paperwork is unchanged because its screen never asks for the step.
test("bill, paperwork and upload-centre screens do not shrink", () => {
  const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  for (const path of [
    "app/UploadCentreSheet.tsx",
    "app/bills/BillsInbox.tsx",
    "app/bills/list/BillForm.tsx",
    "app/bills/owed/OwedView.tsx",
    "app/maintenance/[id]/MaintenanceBills.tsx",
    "components/BillPhotoField.tsx",
    "components/BillPhotosSection.tsx",
    "components/BloodTestList.tsx",
    "components/ProcedureList.tsx",
    "app/blood-tests/new/BloodTestForm.tsx",
    "app/procedures/new/ProcedureForm.tsx",
    "app/deliveries/DeliverySteps.tsx",
    "app/deliveries/RecordDeliveryForm.tsx",
    "app/clinic-visits/[id]/ReportSection.tsx",
    "app/medical/photos/MedicalPhotoUploader.tsx",
    "app/management/foundation-papers/PapersPanel.tsx",
  ]) {
    assert.doesNotMatch(source(path), /shrinkPhoto|shrink: true|^\s+shrink$|<AttachmentUploader shrink/m, path);
  }
  for (const path of ["components/AttachmentUploader.tsx", "components/DeferredUploads.tsx"]) {
    assert.match(source(path), /shrink = false/, path);
  }
});
