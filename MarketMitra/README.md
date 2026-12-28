# MarketMitra

A local content studio for sellers. One approved set of product facts produces Instagram, Facebook, WhatsApp and LinkedIn posts plus a product listing. The studio includes an editable brand kit, history and a seven-day plan that reuses the saved copy. It does not post to social networks.

## Run on Windows

Use Python 3.11 or newer and Node.js 24.14 or newer. The Python backend uses only the standard library. The root npm workspace manages the frontend dependencies. In PowerShell, run the following from this folder.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [MarketMitra](http://127.0.0.1:4173). Use the same address each time so the browser can find your session. During development use `npm.cmd run dev` in place of the build and start commands.

## Groq Cloud

Create a key in the [Groq console](https://console.groq.com/keys). If the project root has no `.env` yet, copy `.env.example` to `.env`. Enter your key after the equals sign, save the file, then choose **Set up Groq** or **Groq Cloud** in Studio and **Check connection**. No restart is required. The Python backend reads settings on each request. Process environment variables take priority.

```dotenv
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
GROQ_VISION_MODEL=qwen/qwen3.8-27b
```

Keep the key in the root `.env` file. Never use a `VITE_` prefix. The connection check asks Groq which models the key can access. Writing uses GPT-OSS 120B with low reasoning effort for English, Hindi and Telugu. Photo analysis uses Qwen 3.8 27B. Model access, quotas and charges depend on your Groq account. See [Groq models](https://console.groq.com/docs/models), [vision](https://console.groq.com/docs/vision) and [structured outputs](https://console.groq.com/docs/structured-outputs).

Groq receives the approved product details, brand preferences and writing instructions. For revisions the app includes the current draft and relevant conversation. The photo stays local until you choose **Analyze with Groq**. This sends a resized JPEG for visual analysis. Check each observation and select only details you can verify. Quick drafts use offline templates without a key.

## Try the studio

1. Open the interactive example on the landing page and choose **Open studio**. Start with the fictional Soléa example or select **New product**. Set a writing style, preferred call to action, terms to avoid and defaults in **Brand kit**. Your custom call to action is used verbatim.
2. Upload a JPG, PNG or WebP up to 12 MB. Choose **Analyze with Groq** for photo suggestions or type the details yourself. Props and labels can be misidentified.
3. Add a name, optional rupee price, and features separated by commas or line breaks. Choose the audience, tone and language. Optionally pick an occasion such as Sankranti, Diwali or Eid, or type your own. Presets include local greetings. Custom occasions keep the wording you enter.
4. Select **Generate content**, choose a campaign goal, review the facts, then confirm or choose a quick draft.
5. Switch tabs, edit, copy or regenerate. Each generation creates a history entry. Edits update that entry. The opening example is temporary.
6. In **Planner**, choose a saved campaign and start date. Download the week as text or export an .ics file with seven all-day reminders. Calendar import and actual publication are manual.

## Captions and revisions

AI defaults to **Medium** and three variations per channel. Short targets 30–60 words, Medium 80–120, Long 150–220 and Detailed 250–350. WhatsApp caps longer modes at 80–120. Detailed Instagram targets 250–300 words within 2,200 characters. Counts include the price and call to action and exclude hashtags. The listing has additional search keywords.

The active channel comes first. By default, one request writes three variations together per channel, for five writing requests across the campaign. Longer Hindi and Telugu drafts may use smaller batches. If a draft fails validation, only the rejected variations are requested again, once. Studio saves each variation that passes review to History and continues with the other channels. Choose **Pause** to stop after the current batch, or **Finish remaining** to request only missing variations, starting with the active channel. For short Groq rate limits, Studio waits the requested time (up to 30 seconds) and retries once. **Use quick draft** creates one short template per channel offline.

Choose a numbered variation and open **AI assistant** to revise it, change language or ask for up to five alternatives. Opening the assistant pauses the queue. Regeneration and edits use the saved product. Generate a new campaign after changing facts. Each channel retains up to 20 previous versions and 12 conversation turns. The three most recent turns provide context. Use **Undo** or restore an older version. A selected variation becomes the one used by the planner and download. Check facts and translations before sharing. Automated checks catch common unsupported numbers and claims but cannot verify every assertion.

## 3D product mockups

The viewer needs WebGL 2. Choose Dropper, Jar or Carton and change the colour. Your product name, brand and size appear on the label. Photo board displays an uploaded photo on a flat model. **Photo** shows the source image. Mockups use editable shapes and do not reconstruct a scanned object. Drag or press arrow keys to rotate, use plus and minus to zoom, and press Home to reset. Use the camera for a PNG or download a GLB model. Shape, angle and colour are temporary and do not change the product facts or photo.

## Review and reuse

- **Check copy** shows character and word counts, checks rupee prices, looks for common claims and numbers outside the approved details, and checks social posts for duplicate hashtags and calls to action. Review any suggested edits and select **Save changes** to apply them. The results are rule-based writing aids and cannot verify all product claims.
- Use the download icon next to **7-day plan** to save all five current outputs in one UTF-8 text file. Unsaved edits are excluded.
- Star a draft in **History** to find it again in **Starred**. Search history by product, language or occasion. With at least two saved drafts, choose **Compare**, select two, and choose **View side by side**. Switch channels, copy either version, or open a draft. The comparison stacks on small screens.
- Use the arrow keys, Home and End on focused platform tabs. Studio keeps motion under your control. Landing page effects respect the system reduced-motion setting.

## Navigation

The [landing page](http://127.0.0.1:4173/) has a sample, guided tour and FAQ. The [studio](http://127.0.0.1:4173/studio), [sign-in](http://127.0.0.1:4173/sign-in) and [sign-up](http://127.0.0.1:4173/sign-up) screens support direct links. The animation draws projected 3D ribbon surfaces and honours reduced motion.

## Where data lives

The React / TypeScript frontend and Python server run on a loopback address. SQLite stores accounts, brand defaults, generated copy and resized photos in `.local/marketmitra.sqlite`. Treat this directory as private. A guest cookie lasts 30 days. Create a local account from the avatar menu to retain history across sessions. Guest drafts transfer when you sign in. Email is a local identifier only. There is no email service or password reset. This is a single-computer app, not a public hosting configuration.

## Checks

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:ui
```

UI checks use installed Chrome, an in-memory database on port 4198 and a deterministic test provider for the AI workflow. Set `$env:LIVE_AI='1'` before the UI test only when you want to use your configured account and spend Groq quota on the photo and multilingual tests. The tests use the fictional sample photo.

## Project structure

- `frontend/src/main.tsx` coordinates Studio. `assistant.tsx`, `product-stage.tsx` and `render-product.ts` handle revisions and 3D interactions. `frontend/tests` holds client and browser tests.
- `backend/app.py` serves the built frontend and JSON API. It upgrades the original SQLite schema in place and preserves accounts and draft IDs. `backend/studio.py` manages variations and versions. `backend/engine.py` handles multilingual prompts, batching and validation. `backend/groq_cloud.py` manages Groq requests. `backend/quick.py` handles offline templates. Python tests live in `backend/tests`.
- Run `python backend/app.py` after building to serve the local app without npm. The development command proxies Vite requests to Python on port 4174. The default configuration binds to the loopback interface only.

