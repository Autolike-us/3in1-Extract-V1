# Aurora Extract 0.5.3: update notes (do NOT submit until the owner approves)

Includes everything in 0.5.2, plus fixes from the 0.5.2 retest.

**What's new since 0.5.2:**
- Facebook comments:
  - Every comment and reply is saved. Before, most were skipped because Facebook adds the comment's ID to the commenter's name link.
  - Each reply gets its own author, text, time and link.
  - When the comments scroll inside a box on the post's page, that box is scrolled to load more.
- Facebook posts: the date is the post's own date, never the date of a comment under it.
- Facebook page details: category and bio are found when Facebook splits "Page · Category" over separate lines or spreads the page over several sections. If they are still missing, the debug log shows the Intro lines.

**Store answers:** unchanged. No new permission and no new host.
