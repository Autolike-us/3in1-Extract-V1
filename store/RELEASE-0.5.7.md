# Aurora Extract 0.5.7: release candidate (not yet approved; one retest of this exact store build first)

Upload `dist/aurora-extract-0.5.7.zip`: the store build, without the test panel.

**Store answers:** unchanged since 0.5.0. No new permission and no new host.
The listing's "Good to know" section and the reviewer test steps are updated in LISTING.md: paste them into the store.

## What's new since the last store version: only what a real-page test showed working

- Runs happen in a small Aurora window of its own, and your tab is left alone. The window opens in front. If it is covered, Aurora brings it back once, and the card in your tab has a "Show the Aurora window" button. The first 3 runs show a tip to keep the window visible.
- Facebook posts:
  - Only feed posts.
  - One row per post.
  - Author, reactions, comments and shares filled in (20/20 in the 0.5.2 test).
  - A pinned or featured post is marked "pinned".
- Facebook comments:
  - Each comment and reply has its own author, text, time and link.
  - "View more" is pressed until the list stops growing.
  - Tested: 68 of about 115 on a large post (0.5.5).
- Instagram:
  - Hashtag pages on the new search page (30/30).
  - Follower lists with full names (92/94).

## Changed in 0.5.6–0.5.7, not yet confirmed on a real page

- Facebook page category and bio: rebuilt from the exact lines in the 0.5.5 debug log. It passes a test with those lines, but needs the Z1 retest.
- Facebook comments that are only a photo or GIF: meant to be kept as "[photo / GIF]". In 0.5.5 there were 0, so don't claim it until a retest shows some.
- Facebook comments whose text sits outside the usual box: a second way to read the text.
- "Get post dates (slower)" (new option, off by default): opens each post's own page (up to 40) to find its date. Unproven on a real page.

## Known limits (say so in the listing)

- Facebook post dates are usually blank with the option off (0/20 in the 0.5.5 test).
- Facebook comments: about 60% of a large post's comments. The "All comments" switch was never found on the real page.
- Facebook video posts: some video files are not exposed (3–4 of 20 in tests). Those rows are marked videoMissing, and a warning is shown.
