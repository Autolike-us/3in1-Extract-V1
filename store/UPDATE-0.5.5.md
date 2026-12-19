# Aurora Extract 0.5.5: update notes (do NOT submit until the owner approves)

Includes 0.5.2–0.5.4, plus fixes from the 0.5.4 retest.

**What's new since 0.5.4:**
- Facebook page details:
  - Waits a few seconds for the Intro box to finish drawing before reading it.
  - Buttons and link lines ("Sign up", "· nasa.gov") are never taken as the category or the bio.
- Facebook posts: when a date isn't in Facebook's page data, Aurora points at the post's date link and reads the full date from Facebook's own tooltip, the one you see when you hover. If neither works, the date is left blank.
- Facebook comments:
  - Finds the "Most relevant" control even when Facebook wraps it in extra layers, then switches the list to "All comments".
  - Comments that are only a photo, GIF or sticker are kept and marked "[photo / GIF]".
- Debug log: says where each post date came from, and shows the Intro lines and one text-less comment if something is still missing.

**Store answers:** unchanged. No new permission and no new host.
