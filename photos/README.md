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
    "date": "Jul 2025"
  }
]
```

Tips: resize to about 1600 px on the long side and save as JPEG quality ~80 (aim for under 400 KB each),
for example `magick in.jpg -resize 1600x1600\> -quality 80 out.jpg`. Write `alt` as what the photo shows.
