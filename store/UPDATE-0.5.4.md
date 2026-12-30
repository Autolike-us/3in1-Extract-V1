# Aurora Extract 0.5.4: update notes (do NOT submit until the owner approves)

Includes 0.5.2 and 0.5.3, plus fixes from the 0.5.3 retest.

**What's new since 0.5.3:**
- Facebook page details: category and bio are read in Facebook's newer page layout. That layout has no "Intro" title and no "Page ·" prefix; the bio and the category sit under the followers line.
- Facebook posts: the date comes from Facebook's own page data. On screen, Facebook scrambles the date text, so 0.5.3 saved nonsense like "8Mjrptj.com". If no real date is found, the date is left blank.
- Facebook comments:
  - Switches the list from "Most relevant" (a short list) to "All comments".
  - Keeps pressing "View more comments" and "View replies", and waits for each batch to load.

**Store answers:** unchanged. No new permission and no new host. The existing Facebook listener (already used for video files) also notes post times; nothing is sent anywhere.
