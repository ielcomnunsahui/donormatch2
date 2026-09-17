# Newsroom: clickable links + full post editing

## 1. Links inside announcement text become clickable

Right now the full text of an announcement is shown as plain text, so a web address typed
into it is not clickable. Only the separate "attachment link" field turns into a button.

Change: when an announcement is opened in the newsroom reading view, any `http://`,
`https://` or `www.` address in the text is turned into a real link that opens in a new tab,
styled in the brand colour with an underline. Line breaks and paragraph spacing stay as they
are today. The same treatment applies to the summary text.

## 2. Admins can edit and manage existing posts

The Newsroom tab in the admin dashboard can currently only create, publish/unpublish and
delete. Add full editing:

- Each post in the admin list gets an "Edit" button.
- Editing loads the post into the same form (title, category, summary, full text, attachment
  link, photo, publish toggle), which switches to "Update announcement" with a "Cancel" button.
- Saving updates the existing post instead of creating a new one.
- A new photo can be uploaded to replace the existing one; the current photo is shown as a
  small preview with a "Remove photo" option. Leaving it untouched keeps the existing photo.
- Publish/unpublish and delete stay as they are, with a confirmation step before deleting.
- The admin list shows a small thumbnail and the attachment link so posts are easier to scan.

## Technical notes

- New helper `src/lib/linkify.tsx` — splits text on a URL regex and returns React nodes with
  `<a target="_blank" rel="noopener noreferrer">`; used in `ReportsPage.tsx` for `body` and
  `summary` (and in `LatestNews.tsx` summaries if needed, plain text is fine there).
- `NewsAdmin.tsx`: add `editingId` state; `handleSubmit` branches between
  `insert` and `update().eq("id", editingId)`. Image upload path unchanged (`news-photos`
  bucket, signed URL). No database or policy changes — the existing admin update policy on
  `news_posts` already allows this.
