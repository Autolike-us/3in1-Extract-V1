# Aurora Extract 0.5.11: release candidate (not yet approved; one retest of this exact store build first)

Upload `dist/aurora-extract-0.5.11.zip`: the store build, without the test panel.

**Store answers:** unchanged since 0.5.0. No new permission and no new host.
The listing's "Good to know" section and the reviewer test steps are updated in LISTING.md: paste them into the store.

## What's new since the last store version: only what a real-page test showed working

- Runs happen in a small Aurora window of its own, and your tab is left alone. The window opens in front. If it is covered, Aurora brings it back once, and the card in your tab has a "Show the Aurora window" button. The first 3 runs show a tip to keep the window visible.
- Facebook posts:
  - Only feed posts.
  - One row per post.
  - Author, reactions, comments and shares filled in (20/20 in the 0.5.2 test).
- Facebook comments:
  - Each comment and reply has its own author, text, time and link.
  - "View more" is pressed until the list stops growing.
  - Tested: 75 of about 122 on a large post (0.5.7).
- Instagram:
  - Hashtag pages on the new search page (30/30).
  - Follower lists with full names (92/94).
- Results preview: "Show all rows and all columns", with row numbers (0.5.7 test: 20 rows, 15 columns).
- Facebook page details (0.5.9 test on NASA): name, category ("Government organization"), bio, email and followers all correct.
- Facebook comments (0.5.8 test, 75 of 126):
  - No dates as comment text (was 7).
  - Photo comments kept as "[photo / GIF]" (5) and GIFs as "[GIF]" (1).
  - Every author link has its profile id (22 were missing).

## Changed in 0.5.10–0.5.11, not yet confirmed on a real page

- Websites: only the page's own links, not links inside its posts. 0.5.9 also listed a newsletter link from a post, giving 3 websites instead of 2.
- The page's action button link ("Sign up", "Shop now"…) goes in its own column, actionLink, not in websites. On NASA, Sign up leads to a newsletter form.
- Pinned posts marked "pinned": unproven (NASA had none).

## Removed

- "Get post dates (slower)" (0.5.7): it found 0 of 20 dates in the 0.5.7 test, with the option on or off, and it made the run 50 seconds slower. It is gone until there is a way that works.

## Known limits (say so in the listing)

- Facebook post dates on Pages are blank (0/20 in the 0.5.5 and 0.5.7 tests). Facebook does not show them in a way Aurora can read.
- Facebook comments: about 60% of a large post's comments (75 of 126 in the 0.5.8 and 0.5.9 tests). On a post's own page Facebook shows no "Most relevant / All comments" control (0.5.9 debug log), so Aurora reads the comments Facebook loads.
- Facebook video posts: some video files are not exposed (3–4 of 20 in tests). Those rows are marked videoMissing, and a warning is shown.
