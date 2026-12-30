# FLIQ Studio 4.0 feature checklist

This maps the requested 144 entries to FLIQ. The numbers refer to the request, not a verified count of premium entitlements. A working feature in FLIQ can give a different output from SCRL.

| Requested entries | Where to find them and what to expect |
| --- | --- |
| 1–12 | Continuous canvas, slides 1–20, draggable layers that cross seams, multiple photos, slide guides, panorama, reorder, swipe preview and automatic cuts. |
| 13–18 | Six aspect ratios including 4:5, blank project, zoom, repositioning and numbered exports. |
| 19–36 | Search, favorites, editable layouts and categories including Travel, Wedding, Photo dump, Story, Film, Minimal, Grid, Portfolio, Seasonal, Fashion, Outdoor, Trending, Recap, Beauty and Wellness. Trending is a curated theme. The 1,011 entries include 27 base designs, 216 existing variations and 768 new variations. |
| 37–39 | **Templates → Community templates** shares and installs layout files offline. A self-hosted gallery supports public browsing and contributor updates. No hosted community, moderation service or recurring content release is included. |
| 40 | **AI templates** analyzes the cover for theme suggestions. **AI stories** ranks selected photos and produces an editable layout. |
| 41–54 | **Adjust** includes crop, fit/fill, resizing, rotation, placement, overlap, color, exposure, filters, precise movement and position nudges. |
| 55–60 | **Layers** and selection toolbar offer stacking, front/back, duplicate, delete and undo/redo. |
| 61–62 | Portrait segmentation, person/background split and text behind. Object studio supports tap selection and manual mask correction. Complex regions can need retouching. |
| 63–64 | Cover-based templates, scene-matched sticker suggestions, matching labels and stickers made from your own photos. No text-to-image generator. |
| 65–73 | **Effects studio** offers Paper, Night flash, Golden hour, Gems, Motion, Instant film, Disposable and Hair tint. Local vision models estimate regions or facial points. Conventional compositing supplies the visual treatments. Results depend on the subject. |
| 74–75 | **AI stories** builds a year recap and a poster from selected files. Recaps sort by available file modification times and allow editing the year label. Posters use up to five ranked photos. |
| 76–82, 84–90 | **Slides → Custom grid / Add another grid**, drag the photo handle onto a frame, combine with freeform layers, try **Feed grid**, panorama, scrapbook and booth layouts. |
| 83, 142–144 | Existing video layers can replace photo frames. Mixed projects support still exports or motion rendering. A single Instagram upload mixing separate video files with stills is not automated. |
| 91–103 | Eight emoji packs, shape stickers, hand drawing, overlays, instant and film frames, torn paper, borders, cutouts and moveable decorations across slides. Emoji appearance depends on the device. |
| 104–114 | Text layers, handwriting styles, 20 built-in font choices, imported fonts, color, highlights, outlines, date labels and decorative captions. Custom font files stay local. |
| 115–122 | Solid and gradient backgrounds, a photo across one or all slides, cutouts, replacement, motion and multiple layers. Unlock a photo background from Layers to change its crop. |
| 123–129, 132 | Preview and swipe, ordered JPG/PNG, ZIP, Android gallery and share intents for Instagram and TikTok. The receiving app controls supported files, caption handling and final confirmation. |
| 130–131 | **Export → Caption & schedule** offers draft, copy and Android calendar reminder. Actual timed publishing requires the optional server, public HTTPS and an authorized account. Tested with a simulated publishing API only. |
| 133–136 | Brand kit, editable project exchange and review comments. Experimental live sync for existing layers requires compatible peers on the same network. Public layouts require a server or sharing files yourself. |
| 137–141 | Android app, desktop web source, business, portfolio and campaign layouts. The repository includes instructions to host the web editor. |

## Extra requests

- **Large selections** support 1–100 photos per batch and up to ten per slide in Auto layout. Use 10–20 slides for 100 photos. The picker can deliver smaller batches. Use Add to extend the current selection.
- **Best shots and duplicate suggestions** use local exposure, contrast, sharpness, facial landmarks and thumbnail differences. Check the results manually. The app never deletes originals from the system gallery.
- **Face crop, Enhance and Match colors** adjust the framing or image controls. Color matching approximates brightness, contrast, saturation and warmth. **Remove** uses an AI-assisted mask and local pixel fill. Complex backgrounds may show seams.
- **AI layout, Travel diary and Remix** create editable stories. Alignment guides and layer snapping help refine the placement. My layouts stores custom templates.
- **Watermark-free export** includes automatic 1080-pixel sizing, 2× size and 4K long-edge output. Source-size export applies to one selected image up to 48 MP, subject to available memory. Original imports are local when storage permits. Restored backups and rasterized effects use working copies. Exporting a large canvas cannot recover lost detail.
- **Offline editing** includes models, before/after effect comparison, local TTF/OTF/WOFF/WOFF2 import, automatic draft saving and ten previous revisions. Undo and redo have no fixed step count within the session. Available RAM, storage and WebView limits still apply.
- **Low-memory measures** include smaller cached previews and per-slide decoding. High-resolution output, very long undo histories and large backups can still exceed device limits.

## Verification scope

Automated checks cover 1,011 templates at six ratios, 1,360 photo/slide combinations, 100 distinct JPEGs across ten styles, 20 ordered exports, save/reopen, local inference, font and revision persistence, template privacy and simulated server scheduling. Browser tests run against staged APK assets using a mock Android bridge. Physical Android behavior and live account publishing remain unverified. See [the test and installation guide](README.md).
