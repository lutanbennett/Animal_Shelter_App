# An origin's photos and videos on the website (#ostry t7, 0674)

- **Origin uploads were approved on save** (0346 approved anything that was not a resident, event or project picture, because nothing public
  read it). Publishing on `approved_at` alone would have published every private rescue picture already filed. 0674 makes origin media born
  unapproved and returns what was already filed to waiting, once (only while the view does not exist, so a re-run takes no approval back).
  Production gets the same reset when 0674 is applied.
- **Approval is the publication decision**, per item, in Photos to approve (new Origin media tab, `photos.approve`), with Private only and
  Remove, as for event and project photos. `photos.approve` may now see, answer and delete origin media in the database, as it may theirs.
- **It does not depend on the story choice** (none / same / separate). That choice is about the words; a file is public because a person
  approved that file, so an origin with no public story can still have a page of pictures. The adoption page links to it when there is an
  approved story or any approved media.
- `public_origin_media` carries no origin name, date or story. Same animals as the story view: listed, not adopted, not deceased.
- One PR with its schema, against the schema-first habit (the brief allowed either): the migration alone would leave new uploads waiting with
  no screen to approve them on.
- Not done, as before: adopted animals' journey page shows neither the story nor this media.
