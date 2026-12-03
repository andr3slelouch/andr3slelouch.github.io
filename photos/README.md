# Photos

Put photos for the home page's "Talks and photos" section here, then list them in
[`/assets/data/photos.json`](../assets/data/photos.json). The section stays hidden while that list is empty.

```json
[
  {
    "src": "/photos/2025-conference-talk.jpg",
    "alt": "Luis presenting a slide about polyglot persistence to a room",
    "caption": "Presenting the polyglot persistence chapter",
    "event": "Conference name, City",
    "date": "Jul 2025",
    "pos": "50% 30%"
  }
]
```

`pos` is optional: it sets which part of the photo stays visible in the 4:3 thumbnail
(CSS `object-position`), useful for portrait shots so heads aren't cropped. The lightbox always shows the full photo.

Tips: resize to about 1600 px on the long side and save as JPEG quality ~80 (aim for under 400 KB each),
for example `magick in.jpg -resize 1600x1600\> -quality 80 out.jpg`. Write `alt` as what the photo shows.

## Privacy rules for this folder

- Only the processed `photos/*.jpg` files are committed. Raw camera folders and `.zip` archives in here are
  ignored by `.gitignore` (`photos/*/`, `photos/*.zip`), so they never reach GitHub.
- Strip all metadata before publishing: phone photos carry GPS coordinates. Re-saving with Pillow without
  passing `exif=` (or `magick ... -strip`) removes it.
- Prefer photos where only Luis is identifiable. If someone else's face is visible and you don't have their
  permission, pixelate it before publishing.
