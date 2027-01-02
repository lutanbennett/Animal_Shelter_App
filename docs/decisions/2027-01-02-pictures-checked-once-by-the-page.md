# A page that shows photos checks once, and its pictures do not ask again

Lutan, 2027-01-02, the morning Photos to approve stopped the live site: *"The only thing it needs to do is filter first (my shelter / shelter
photos, then check permissions once, then return results)"*.

**Before.** The page read its rows under the login's own cards, which is the whole check. Then each picture arrived as a request of its own that
knew nothing of it, and the database was asked again per picture (`drive_file_access`, or in groups `drive_file_access_many`): 22 public views and 16 tables.

**Now** (`src/lib/photos/page-files.ts`). Once the rows are read, the page notes on the server that this signed-in session, at this shelter, was shown
these files. A picture or video request for a noted file is served without asking. Notes last 5 minutes. First used on Photos to approve.

- **It is the same rule, not a second one.** A file is noted only when the signed-in client could read the row that holds it, which is what
  `can_see_drive_files()` looks for. No card, role or activity is named in it, and nothing new is granted.
- **Not noted means "ask", never "no".** A restart, an expired note, a renewed sign-in or the Cloudflare fallback costs the old question and nothing else.
- **A copied link opens for nobody else.** The note is keyed on a hash of the session's own access token and the shelter. Signed out is never noted.
- **Kept in memory rather than signed into the address.** A signed address needs a new secret on every host, changes every picture's address, and can be copied.
- **The cost:** a login whose card is taken away can still open, for up to 5 minutes, pictures it had already been shown.
- **Each request still checks the sign-in** (`src/lib/supabase/proxy.ts`), as every request in the app does. This removes the permission question, not that one.

Measured on dev in a browser, 47 project photos waiting: pages of 20, 20, 17 and 3 pictures, **0 permission questions**; the same link signed out, 404;
a file no page had shown, 1 question, as before.

**Where else it fits:** any page drawing many private photos from rows it has just read. Not for public photos: a noted file is served as private, uncached.
