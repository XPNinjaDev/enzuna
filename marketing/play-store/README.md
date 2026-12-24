# Google Play Store assets

Generated for Play Console upload. The chosen listing set is the upright panorama: shots 1 to 3 connect across a shared canvas, and shots 4 to 5 stay self-contained.

Regenerate after mockup changes:

```bash
cd marketing
npm run play-store
```

That command refreshes the Play icon, rebuilds the variant sets, and applies the panorama set into this folder.

To compare or switch sets:

```bash
npm run play-store:variants
node create-play-store-variants.mjs --apply upright
node create-play-store-variants.mjs --apply tilted
node create-play-store-variants.mjs --apply panorama
node create-play-store-variants.mjs --apply panorama-mid
```

The mid panorama set is also copied into [`../play-store-mid/`](../play-store-mid/) as a separate upload folder. Shot 1 and shot 5 stay standalone, and shots 2 to 4 connect.


## Files

| File | Spec | Use in Play Console |
| ---- | ---- | ------------------- |
| `play-icon-512.png` | 512×512 PNG with alpha | Store listing → App icon |
| `feature-graphic-1024x500.png` | 1024×500 PNG (no alpha) | Store listing → Feature graphic |
| `screenshots/01-today.png` | 1080×1920 | Phone screenshots (1) |
| `screenshots/02-profile-notes.png` | 1080×1920 | Phone screenshots (2) |
| `screenshots/03-family.png` | 1080×1920 | Phone screenshots (3) |
| `screenshots/04-people.png` | 1080×1920 | Phone screenshots (4) |
| `screenshots/05-privacy.png` | 1080×1920 | Phone screenshots (5) |

Store copy: [`../STORE_LISTING.md`](../STORE_LISTING.md)

Screenshots are HTML mockups from `screens.html` (fictional contact data). Upload all five phone screenshots in this order. Shots 1 to 3 are designed to sit side by side in Play search.
