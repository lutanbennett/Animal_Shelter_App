# The origin views also list recently adopted animals (#jyorg t1, 0684)

- The journey page shows only animals in `public_recent_adoptions`, and both origin views left adopted animals out. 0684 adds that set by
  reading `public_recent_adoptions` itself, so the publication gate (90 days, public, text approved, not deceased) is not copied.
- An adoption older than 90 days drops out again, as the journey page itself does.
- `/adopt/<id>/origin` does not change for adopted animals: it also asks `public_resident_profiles`, which still leaves them out, so it
  stays a 404. The journey page is where an adopted animal's origin shows.
