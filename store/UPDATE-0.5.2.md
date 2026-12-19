# Aurora Extract 0.5.2: update notes (do NOT submit until the owner approves)

Fixes from the browser-agent test round (tester build).

**What's new:**
- The small run window now opens in front, at the right of your window. Before, it opened behind your window, and Chrome paused it there because it was covered. If it gets covered, Aurora brings it back to the front once. After that, the progress card in your tab shows a "Show the Aurora window" button.
- Facebook posts:
  - Only real feed posts are saved: no notifications, no comment cards, and no second copy of the same post under another link.
  - The saved link is the post itself, not a photo inside it.
  - Reactions, comments and shares are also read from the labels Facebook uses now.
  - On a page's own timeline, the author is the page.
- Facebook comments:
  - Opens the "N comments" list when it is closed.
  - Also reads comments in Facebook's newer layout, which does not mark comments the old way.
- Facebook page details: category (for example "Government organization") and bio are read from the Intro box.
- Instagram hashtags: also works on Instagram's newer search page (explore/search/keyword/?q=#tag).
- Instagram followers / following: the full name is read again.
- Instagram comments: GIF comments are marked "[GIF]" instead of an empty text.
- Debug log: a short outline of the first post or comment card, so the next problems can be fixed from the log.

**Store answers:** unchanged. No new permission and no new host.
