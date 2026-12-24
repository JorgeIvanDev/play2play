# Widget guide

For a sponsor's web, app and security teams. The [builder](../src/app/%28demo%29/widget/widget-builder.tsx) at `/widget` writes these snippets for you.

## Add it

**With a script.** It sizes itself.

```html
<div data-play2play="your-key"></div>
<script async src="https://PLAY2PLAY-ADDRESS/embed.js"></script>
```

If your page adds the `<div>` later, call `window.Play2Play.mount()`.

**Without a script.** For sites that don't allow outside code. There is no JavaScript in this version at all.

```html
<iframe
  src="https://PLAY2PLAY-ADDRESS/embed/your-key?script=off"
  title="Kids’ sports funding, checked by PLAY2PLAY"
  loading="lazy"
  referrerpolicy="no-referrer"
  sandbox="allow-popups allow-popups-to-escape-sandbox"
  style="width:100%;height:480px;border:0"
></iframe>
```

**In a native app.** Read the numbers and draw them your way.

```
GET https://PLAY2PLAY-ADDRESS/api/v1/widgets/your-key
```

## Match your brand

| Option    | Values                  | Default   |
| --------- | ----------------------- | --------- |
| `layout`  | `card`, `strip`         | `card`    |
| `theme`   | `light`, `dark`, `auto` | `light`   |
| `corners` | `round`, `square`       | `round`   |
| `accent`  | `#rrggbb`               | `#e66f08` |

Use them as `data-` attributes on the `<div>`, or as query parameters on the iframe address. If your color is hard to see on the background, the widget darkens or lightens it just enough.

## What you can't change

- **The numbers and the words.** They come from our records. An address can change the color, never the count.
- **"This gift is fixed. Playing more doesn't change it."** It protects your customers, and it protects you.
- **The link to the proof.** Anyone can see what is behind the number.

There is no bet, deposit or donate button, and there won't be one.

## For your security review

- **It can't send anything.** Its Content-Security-Policy starts from `default-src 'none'`, so the browser blocks every request it could make.
- **It learns nothing.** No cookies, no tracking, and no referrer, so we can't see which page it is on.
- **It stays in its box.** It runs in a sandboxed iframe, and `embed.js` never reads your page.
- **It's small.** The widget is one page under 9 KB, and the loader is under 3 KB. No fonts, images or libraries.

If your site has its own Content-Security-Policy, allow our address in `frame-src`, and in `script-src` if you use the script.

## The API

Public, read-only, no key, open to any origin. Cached for five minutes.

```json
{
  "version": 1,
  "key": "thimblewick",
  "sponsor": "Thimblewick Games",
  "simulated": true,
  "committedCents": 2000000,
  "paidCents": 1110000,
  "verifiedSpots": 38,
  "verifiedSpotsExact": true,
  "verifiedSpotsLabel": "38",
  "awaitingSpots": 50,
  "programs": [
    {
      "sport": "soccer",
      "state": "IL",
      "season": "fall-2026",
      "stage": "verified",
      "spots": 40,
      "verifiedSpots": 38,
      "verifiedSpotsLabel": "38"
    }
  ],
  "updatedAt": "2026-12-21T16:15:00.000Z",
  "proofUrl": "https://PLAY2PLAY-ADDRESS/proof/thimblewick"
}
```

- Show `verifiedSpotsLabel`, not `verifiedSpots`. When a program filled between 1 and 4 spots we withhold its count, and the total says "At least 38" so nobody can work it out by subtracting.
- `awaitingSpots` are paid for but not checked yet. Please don't call them impact.
- While `simulated` is true, say so next to the numbers.
- We may add fields to version 1. We won't rename or remove any.
