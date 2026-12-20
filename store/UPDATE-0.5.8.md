# Aurora Extract 0.5.8 (fixes from the 0.5.7 retest)

- Facebook page name read from the page title (0.5.7 read "Chats").
- Facebook category and bio chosen by what each line looks like, whatever order Facebook puts them in.
- Facebook comments:
  - Dates are no longer kept as comment text.
  - "GIPHY" becomes "[GIF]".
  - Photo comments are found more often.
  - profile.php authors keep their id.
  - The "All comments" control is searched in the whole page.
- Removed "Get post dates (slower)": it found no dates. Facebook Page post dates stay blank, and the listing says so.
