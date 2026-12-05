# Pink Twin 💗

*A pink tax lens for everything "for her."*

**See how much you overpay for products marketed to women.** Snap or type any product marketed to women, and Pink Twin finds its honest twin (the same medicine, the same formula or the same specs, not marketed to women), compares the price per ounce, gram or item, and shows you where to buy it for less.

Built for the **Draki Pink Hackathon** (Dec 4, 2026, San Francisco). The whole demo runs natively on an iPhone in Expo Go, and #FFBAFF is the primary color throughout.

<p align="center"><img src="mobile/assets/paintings/twins.jpg" width="240" alt="Painted pink and blue bottles side by side"></p>

## Try it

**On any phone or laptop, no install:** open **[pink-tax-lens.vercel.app](https://pink-tax-lens.vercel.app)**. It's a progressive web app: on iPhone tap Share, then **Add to Home Screen**; on Android or Chrome tap **Install app**. It then opens full screen like a native app.

**In Expo Go:** install the free **Expo Go** app, then scan this with your phone's camera (or open [this link](exp://u.expo.dev/2aa124f3-a55e-49c3-9cf6-ab25aaba4813?runtime-version=exposdk%3A58.0.0&channel-name=demo) on your phone). The app is published with EAS Update, so it opens without a laptop running.

<p align="center"><img src="pink-twin-qr.png" width="260" alt="QR code that opens Pink Twin in Expo Go"></p>

## Pitch and demo

- **Demo video (24 s):** [pitch/pink-twin-demo-30s.mp4](pitch/pink-twin-demo-30s.mp4): Midol Liquid Gels vs Advil Liqui-Gels, the same ibuprofen 200 mg, a 75% pink tax.
- **Slides (2-minute pitch):** [Pink Twin pitch on Google Slides](https://docs.google.com/presentation/d/11uTyZUL0oXvc4ztteRBQ0aPIPn9SRPm-Lu7dT5kGBww/edit?usp=sharing), with the demo video playing on slide 4. A PowerPoint copy is in [pitch/Pink-Twin-pitch.pptx](pitch/Pink-Twin-pitch.pptx). Details in [pitch/README.md](pitch/README.md).

## What it does

1. **Snap it or type it.** These are two equal ways in: a photo of the product and its shelf tag, or a product name or link. One-tap examples (Canesten cream, Venus razors, Dove body wash) let anyone try it without the product in hand.
2. **Confirm.** Brand, product, size and price are filled in for you, and you can tap any field to fix it.
3. **Results, headline first.** The headline reads "You're paying the pink tax: +$X per oz (Y%)", "No pink tax here" or "No true twin found". Below it:
   - The twin side by side, each on a gallery-style label (name, size, price, price per unit)
   - The twin type (**Same medicine / Same formula / Same specs**) and the formula match (Same formula / Very similar / Different product), with a %
   - **Why they're twins** and **What's different**, plus a **Before you swap** note for medicines with a different labeled use
   - Ingredient lists side by side, with shared ingredients highlighted and the first five numbered
   - Cheaper store-brand look-alikes
4. **Where to buy.** Online stores with price, price per unit and a link, with the cheapest highlighted. Each price is labeled **Live price** (read just now from the store page on a Boat VM) or **Price from search**. **I'll switch** adds the savings to a running total.
5. **Share card.** Runware paints your product as a gouache still life, framed with the pink tax in the corner.
6. **History.** Your scans and a **Pink Tax Saved** total, stored on the phone.

## How a twin is found

Twins aren't one-size-fits-all, so the backend reasons in three passes:

| Pass | What happens |
|---|---|
| 1. Classify | OpenAI decides what kind of product it is and what a fair twin must share. **Medicine:** same active ingredient and strength, any brand or generic. **Personal care:** the same brand's men's or unisex line with the same core formula. **Tools:** same specs. |
| 2. Search | Context.dev runs targeted web searches built from those facts. |
| 3. Pick and explain | OpenAI picks the twin, grades the formula match, and explains the similarities, differences and any safety caution. The server computes price per unit, the premium and the verdict. |

**Verdict rule:** pink tax if the premium per unit is above 0 and the match is Same formula or Very similar; no pink tax if the premium is 0 or below; no true twin if the match is Different product.

## Sponsor tools

| Tool | Used for |
|---|---|
| **OpenAI** | Reading product photos and shelf tags (vision), classifying products, picking and explaining twins, pulling prices out of search results |
| **Context.dev** | Web search for twins, ingredients and store prices, and scraping product pages when you paste a link |
| **Runware** | Every painting in the app, plus the live painting of your product on the share card |
| **Boat** | Live price checks: for each store check, a short-lived Boat Linux VM opens every store page in headless Chrome and reads today's price, then the VM is deleted |

## Architecture

```
iPhone (Expo Go)  ──HTTPS──▶  Vercel serverless backend  ──▶  OpenAI · Context.dev · Runware · Boat
 no keys in the app             keys live only in Vercel env vars
```

- `mobile/`: Expo SDK 58 app (React Native, TypeScript). The same code builds the PWA: `mobile/scripts/build-web.sh` exports it to `backend/public`, so Vercel serves the app and the API from one domain. Six screens, history in AsyncStorage, and every API call falls back to sample data so the demo never dead-ends.
- `backend/`: Vercel functions:
  - `/api/identify`: photo to product (OpenAI vision)
  - `/api/lookup`: product name or link to product (Context.dev and OpenAI)
  - `/api/analyze`: twin, match and verdict (OpenAI and Context.dev)
  - `/api/stores`: online store prices (Context.dev finds the pages, a Boat VM opens them in Chrome for live prices, OpenAI reads them)
  - `/api/paint`: painted images (Runware)
  - `/api/hello`: health check

## Run it

```bash
# app (open with Expo Go on your phone)
cd mobile && npm install && npx expo start --tunnel

# backend
cd backend && npm install && vercel deploy --prod
```

Set these as **Secret** environment variables in Vercel; they are never committed:

```
OPENAI_API_KEY
CONTEXT_DEV_API_KEY
RUNWARE_API_KEY
BOAT_API_KEY   # optional: without it, store prices come from search only
```

## Notes

- **Prices.** Store prices are read live from the store page through Boat when the store allows it; some stores block automated browsers, so those keep the search price and say so. Product prices come from search results when they're available. Otherwise they're marked "typical" or "(est.)" so you can check them.
- **Medicine.** For medicines, the app compares the same active ingredient and strength. It doesn't tell you to swap: when the labeled use differs, it says to ask a pharmacist.
- **Art.** The paintings are generated by Runware from a written style description. No artist is named or imitated.
