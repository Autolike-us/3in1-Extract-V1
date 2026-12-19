# Aurora Extract 0.5.6: update notes (do NOT submit until the owner approves)

Includes 0.5.2–0.5.5, plus fixes from the 0.5.5 retest.

**What's new since 0.5.5:**
- Facebook page details: the "Sign up", "Follow" and "Search" buttons under the followers line no longer stop the reading of the Intro, so the category and bio are read.
- Facebook posts: when a date is not on screen or in the page data, Aurora opens that post's own page in the background and reads the date next to the post's ID. It does this at the run's normal pace, for at most 40 posts per run. It never takes a date from another post; if unsure, the date stays blank.
- Facebook comments: the text is read even when Facebook draws it outside its usual box. If the "Most relevant" control is not found, the debug log lists the controls that were there.

**Store answers:** unchanged. No new permission and no new host (the post pages are on facebook.com, already allowed).
