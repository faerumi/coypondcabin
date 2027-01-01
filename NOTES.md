# What this project taught me about everything outside it

This is the part that isn't in the code: the behaviour of Lively, the browsers, the embeds, GitHub Pages and the two directories this page talks to. All of it cost real debugging to find out, and none of it can be recovered by reading the source. If you're picking this up again after a long gap, read this first.

## Lively Wallpaper

- Lively does not forward the mouse wheel to a wallpaper. Any list that scrolls has to be draggable, or everything below the fold is simply unreachable — there is no way to get at it at all.
- A drag has to stop being a click. Without a movement threshold, dragging a list activates whatever row your finger finished on.
- Lively does not forward the `E` key either, so a build shipped in edit mode is permanently stuck that way for anyone who installs it: labelled boxes everywhere, no clicks working, no way back. Always check the mode before publishing.
- Lively forwards *synthetic* mouse events, and a synthetic `click` doesn't reliably count as the "user activation" the fullscreen API demands — it took two presses. Listening on `pointerdown` instead fixed it. Same applies to anything else gated on user activation.
- Browser dialogs (`confirm`, `alert`) can be suppressed inside a wallpaper. Anything that needs confirming has to be drawn inside the page itself, or the confirmation never appears and the action never happens.
- Lively runs an embedded Chromium. It reports itself as a recent Chrome, but it is not the same build, and HLS support in particular is the open question — the live channels decode in a normal browser, and whether they decode in Lively's CEF is something only testing on the machine answers.

## Autoplay, muting and sound

- Nothing audible can start before the first click or keypress on the page. Audio that tries is refused with `NotAllowedError`. That refusal says nothing about whether the source works — treating it as a failure made every station look dead when they were all fine.
- A stream blocked by the autoplay policy still loads its metadata and still fires `loadedmetadata` and `canplay`. Only the `playing` event proves sound is actually coming out. Anything that clears a "waiting for a click" flag earlier than that throws the retry away and leaves a loaded, permanently silent station.
- Both the Twitch and YouTube embeds have to be created muted and then unmuted in their ready handler. Unmuted autoplay is refused outright, and a refused embed just sits there black with no error to tell you why.
- An embedded player created muted reports its volume as 0. If you mirror the player's volume onto your own control, an exact 0 must be ignored — otherwise that initial reading gets saved as the user's preference and the TV is silent for good.

## The embeds

- YouTube's iframe API: pass only the options that apply. Handing it `videoId: undefined` alongside a playlist makes it treat that as an explicit empty video, and the player comes up black with no error event at all.
- Swapping a playlist on a live YouTube player doesn't take effect on the first try and replays the old video. Destroy the player and build a new one per channel.
- A channel's uploads playlist is its channel id with `UC` swapped for `UU`, and it's ordered newest-first. That's how you play a channel's latest upload with no API key at all.
- A `@handle` YouTube link contains no channel id, and there's no way to resolve one without the API. The channel page's `… more › Share channel › Copy channel ID` is the path to a usable link.
- Twitch's player requires a `parent` naming the host serving the page. Opened from a local file there is no hostname, so Twitch can't work at all from `file://` — it has to be the Pages URL.
- The Twitch embed renders badly below about 640px wide. Build it at 640x360 and scale it down with CSS rather than asking it to lay itself out small.
- The Twitch embed is anonymous — it's authenticated by twitch.tv cookies, which we don't have — so ads play and chat is read-only.
- Twitch's live-status API needs a client secret, which a static page cannot hold. The only honest option is a scheduled job writing a small status file that the page reads.
- Fullscreen has to be requested on the element that contains your own controls, not on the bare video. Fullscreen the video and your exit button ends up outside the fullscreen subtree, where it cannot be drawn — and with no window chrome and Esc not always reaching the page, there's no way back out.

## Browser and CSS gotchas

- A browser allows roughly **six simultaneous connections per host**. A request that's accepted and never answered holds one forever. Six of those and nothing else on the origin loads — not a clip, not a sound, not the background scene video. The page looked frozen and the cause was a stalled audio fetch. Every stalled media load now has its source dropped to free the socket, and every fetch the page makes itself gets a timeout.
- A media file that *errors* fires an `error` event. A file that simply never finishes loading fires **nothing**. Every load needs its own deadline or it hangs silently.
- `MEDIA_ERR_ABORTED` (error code 3) is what changing `src` on a loading element produces. It's our own doing, not a broken file, and acting on it made Random advance by one step instead of jumping.
- A percentage `font-size` resolves against the *parent's font size*, not the box's dimensions. Sizing text to fit a box has to be measured and set in JS; the percentage collapsed to the minimum at every screen size.
- `z-index` does nothing on an element whose stacking context doesn't contain the thing it's competing with, and it does nothing at all on a pseudo-element that's already above you in paint order unless you give it a number too. The fullscreen TV's scanline layer was drawn over the on-screen menu until the menu got its own explicit index in the same context.
- `:fullscreen` is unreliable across engines. Toggling a class from the `fullscreenchange` event and styling off the class is the dependable version.
- Entering or leaving fullscreen tears the video surface down and builds it again. For a second or two that looks identical to a dead stream, so any failure detection has to ignore reports around a fullscreen change.
- Module scripts (`type="module"`) are blocked when the page is opened from a local file path — the `file:` origin fails the CORS check that module loading requires. This page has to keep working from `file://`, so everything is classic scripts. Don't convert it.
- `"contain"` rather than `"cover"` for fitting a fixed-size scene to the screen. `cover` crops, and on a 21:9 monitor that crop silently removed about 184 pixels from the top and bottom — taking the moon and the sleeping cat with it. Edge gaps are the cheaper problem; fill them with a blurred still.
- Filenames with spaces, apostrophes or `#` have to be URL-encoded. A `#` in a filename is otherwise read as the start of a fragment and the file is never requested.

## GitHub Pages

- A `.nojekyll` file at the repo root is required. Without it, Pages runs the content through Jekyll, which ignores any file or folder whose name begins with an underscore or a dot — assets named that way just don't exist on the live site.
- There's a per-file size limit, and the original WAV sound effects blew past it (one file alone was over 100MB, and the set was about 125MB). Converting everything to AAC was what made it fit.
- Pages is **case-sensitive**, unlike Windows. A reference to `Assets/Scene.mp4` works locally and 404s once deployed. Watch this when renaming anything.
- You can't set cache headers on Pages, so a browser happily serves a stale copy of the page forever — which looks exactly like your edit never saving. The workaround is having the page fetch itself, read its own build string out of the server's copy, and reload when they differ. Reload once per build, though: a CDN can answer the ordinary reload from cache and you get an infinite loop.
- An `http:` stream can't load at all once the page is served over `https:`, and the error it produces looks exactly like a dead host. Everything has to be https.

## Radio Browser (the station/channel directory)

- Free, no key, no registration, data in the public domain, and explicitly built for third-party clients. It's the right thing to be using.
- Their how-to asks apps to pick a mirror from the published server list at random, retry down the list when one fails rather than pinning a single host, and report each play back so their popularity ranking keeps working. The first two are doable from a browser; two other requests of theirs — a descriptive User-Agent, and DNS SRV-based discovery — are simply impossible from a page, since browsers forbid both.
- **Their `language` field is not reliable.** Asking for English returns plenty of Bollywood, Hindi, Tamil, Malay and Arabic stations. There's a word filter for the mislabelled ones, and a separate non-Latin-script check on top of it, because a station whose name is in another alphabet slipped straight past a filter written in Latin letters.
- Stations carry several tags each, so categorising by "first tag that matches" is wrong — it filed "Classic Rock 70s 80s 90s" under Jazz on the strength of one stray word. Score every category and take the highest.
- **Stations move hosts.** That's the commonest way a saved favourite stops working, and it's why the station's uuid is worth storing: ask the directory where that uuid lives now and the favourite heals itself without anyone touching it.
- A station disappearing from the directory doesn't mean it's gone — they come back. Mark it, don't delete it.
- Stations that aren't from the directory at all (our own picks) must be exempt from the "is it still listed?" check. Two of them are Spanish and Dutch and never survive an English-only query, and marking them lost was visibly wrong because they played perfectly.
- If the directory is unreachable, remember that. A view that re-renders on the failure callback will call straight back in, and you get three more requests per pass with no delay and no ceiling.

## SomaFM — do not add them back

SomaFM's own API documentation states that their API is **no longer available to third parties**, and they ask not to be linked at all. The reason is that extra listener hours risk pushing them over the threshold onto commercial royalty rates, which would cost them real money. A wallpaper streaming unattended for hours on end is the worst possible shape of traffic for a listener-supported station. They were in this project once and were removed at their request. The variable names in the code still say `soma` — that's legacy naming only, and the stations behind it are unrelated. **Don't re-add them, don't link them, and don't reintroduce them through the directory either.**

## Live streams vs. files

- A live stream that has gone quiet is not the same thing as a dead one, and nothing tells you which you've got. The events lie in both directions.
- A live stream fires `stalled` and `waiting` **routinely** while it rebuffers. Handling those as death rotated the whole station list while audio was still playing. Once a station has started, only a real error or the stream actually ending counts.
- Equally, an error can arrive *late* — from a load that was already replaced, or from a blip the stream recovered from — and land after sound is coming out again. Before declaring anything failed, check whether it's audibly playing; the sound is the deciding evidence, not the event.
- A stream can also keep its connection open and simply stop advancing, and nothing fires at all for that. The only way to catch it is to watch the playback clock and notice it hasn't moved.
- The policy that works: **a stalled channel gets reloaded, up to twice, before anything switches away.** A few seconds of stall is ordinary — a segment roll, a rebuffer — and reloading the same channel is what recovers it, which is why clicking the channel again by hand always worked. Switching to another channel is the last resort, not the first response. A spell of trouble-free playback should clear the accumulated strikes, or a channel gets condemned for an hour-old blip.
- A live stream that *ends* is usually a half-dead or rate-limited node answering 200 with an empty body. Restarting it directly spins up a request loop as fast as the browser can open connections — it has to go through the same counted, delayed path as every other failure.
- Several stations failing in a row almost always means one upstream problem — a rate limit, a dropped connection — not that every station is dead. Walking the list faster makes it worse. Stop and say so. Hunting for a working station after the listener has already put something else on is pure harm: it keeps hammering a host that's already refusing you, which is exactly how an address gets throttled.
