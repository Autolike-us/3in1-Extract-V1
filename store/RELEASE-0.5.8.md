# Aurora Extract 0.5.8: release candidate (not yet approved; one retest of this exact store build first)

Upload `dist/aurora-extract-0.5.8.zip`: the store build, without the test panel.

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

## Changed in 0.5.8, not yet confirmed on a real page

- Facebook page name: read from the page's own title, not the first heading (0.5.7 read "Chats", the chat sidebar).
- Facebook page category and bio: picked by what each line looks like, not by its position (Facebook changed the order again in 0.5.7).
- Facebook comments:
  - A date (like "Friday, December 18 at 1:55 PM") is never kept as the comment text. 7 rows had this in 0.5.7.
  - "GIPHY" becomes "[GIF]".
  - Photo comments are marked "[photo / GIF]" (0 in every test so far, so don't claim it yet).
  - Authors with a profile.php link keep their id (22/75 had none in 0.5.7).
  - The "All comments" control is also searched outside the comment box. If it is still not found, the debug log lists what it saw.
- Pinned posts marked "pinned": the NASA test had none to show, so this is unproven.

## Removed

- "Get post dates (slower)" (0.5.7): it found 0 of 20 dates in the 0.5.7 test, with the option on or off, and it made the run 50 seconds slower. It is gone until there is a way that works.

## Known limits (say so in the listing)

- Facebook post dates on Pages are blank (0/20 in the 0.5.5 and 0.5.7 tests). Facebook does not show them in a way Aurora can read.
- Facebook comments: about 60% of a large post's comments. The "All comments" switch was never found on the real page.
- Facebook video posts: some video files are not exposed (3–4 of 20 in tests). Those rows are marked videoMissing, and a warning is shown.
