# AI + speech APIs for the voice tutor (research, 2026-12-22)

Scope: a static GitHub Pages app with keys stored in the browser and one learner making about 40–80 LLM calls a day. Free-tier numbers change often. Many of them were cut in late 2026, so re-check them in each provider's console.

## 1. LLM chat from the browser (streaming)

**CORS check.** I ran a live preflight on 2026-12-22 from `Origin: https://example.github.io`. Every endpoint below returned `Access-Control-Allow-Origin` and allowed the `authorization` and `x-goog-api-key` headers:
- Groq: `api.groq.com/openai/v1`
- Gemini, both the native `…:streamGenerateContent?alt=sse` endpoint and the OpenAI-compatible `/v1beta/openai`
- Cerebras
- OpenRouter
- Mistral

An older forum report said the Gemini OpenAI-compatible endpoint failed CORS. That is no longer true.

**Provider comparison**

| Provider | Free limits now | Notes |
|---|---|---|
| **Groq** | The official table lists **10 RPM / 100 RPD / 8K TPM / 200K TPD per model, per organization**. This matches the reported cut on 2026-12-14. | Text models left: `openai/gpt-oss-120b`, `gpt-oss-20b`, `qwen/qwen3.8-27b`. `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` were **shut down on 2026-08-16**, Kimi on 04-15, and Qwen3.6 on 09-14. **8K TPM is the real choke point:** a 2–3K-token system prompt plus history allows only about 2 calls a minute. |
| **Gemini (AI Studio key)** | Google no longer publishes free text limits; they are shown per project in AI Studio. Forum reports (Sep 2026): **3.8 Flash = 20 RPD**, **Flash-Lite ≈ 500 RPD**. | `gemini-3.5-flash-lite` is stable and has a free tier. `gemini-2.5-flash` is deprecated and now routes to 3.5-flash-lite. Free-tier **503 "overloaded"** errors keep coming back, Flash-Lite included. |
| **Cerebras** | No longer a standing free tier: a $5 trial that **needs a card and expires after 30 days**, with gpt-oss-120b limited to 5 RPM. | Not suitable. |
| **OpenRouter `:free`** | 20 RPM. **50 RPD** if you have bought less than $10 of credit in total, **1,000 RPD** at $10 or more. | Upstream providers often return 429s. A `models` array gives automatic fallback. |
| **Mistral (Experiment plan)** | About 1 request/second (third-party figures). Needs phone verification. | Works with CORS. Optional fourth fallback. |

**Language fit.** Qwen3-family models officially support 119 languages, including Vietnamese, and are strong in Chinese. Run Qwen with `reasoning_effort:"none"` for dialogue so it skips thinking tokens and saves TPM. Gemini is strong in both Chinese and Vietnamese.

**Recommended chain**
1. **Primary:** Groq `qwen3.8-27b` (`reasoning_effort:"none"`, about 450 tokens/s).
2. **Fallback 1:** Gemini `gemini-3.5-flash-lite`. It is a different vendor, so it fails independently.
3. **Fallback 2:** Groq `gpt-oss-120b`, then `gpt-oss-20b` (`reasoning_effort:"low"`). Each Groq model has its own 100 RPD quota.
4. **Fallback 3:** OpenRouter `:free`.

**Robustness rules**
- Keep the system prompt under about 1.2K tokens, send only the last 6–8 turns, and set `max_tokens` to about 350.
- Honour `retry-after` and put the failing model on cooldown, stored in localStorage.
- Skip a provider for 60 s after a 503.
- If the first token has not arrived within about 5 s, start the next provider.
- If the stream stalls for 10 s, abort and fall back.
- Paying a few USD a month removes most of the instability. For example, Gemini Flash-Lite paid at $0.30/$2.50 per M tokens comes to roughly $3–4 a month at this usage (estimate).

Sources:
- https://console.groq.com/docs/rate-limits
- https://console.groq.com/docs/deprecations
- https://console.groq.com/docs/model/qwen/qwen3.8-27b
- https://www.grizzlypeaksoftware.com/articles/p/groq-free-tier-in-2027-whats-left-after-a-year-of-cuts-veoij16h
- https://aistudio.google.com/docs/rate-limits
- https://aistudio.google.com/docs/models
- https://aistudio.google.com/docs/pricing
- https://discuss.ai.google.dev/t/gemini-3-8-flash-free-tier-20-rpd-is-too-limited-for-practical-evaluation/180609
- https://discuss.ai.google.dev/t/gemini-3-5-flash-lite-repeated-503-unavailable-including-minimal-text-request/185876
- https://inference-docs.cerebras.ai/support/rate-limits
- https://openrouter.ai/docs/api-reference/limits
- https://qwenlm.github.io/blog/qwen3/

## 2. Speech-to-text for Mandarin

**Web Speech API by platform**
- **Chrome and Edge desktop.** This works well: continuous mode plus interim results. It uses cloud recognition, so it needs the network. On-device recognition shipped on desktop in Chrome 135, but Android is not covered. Don't rely on `onend` to decide that the learner has finished. Use your own silence timer instead.
- **Chrome Android.** `continuous` is unreliable. Every `start()` plays the system beep, so restarting in `onend` produces beeps every few seconds and can fall into restart loops. Use `continuous=false`, start one session per turn only after TTS has finished, or use the MediaRecorder path below.
- **iOS Safari and Home Screen apps.** **WebKit bug 321436 is still open (last update 2026-12-03).** On iOS 27.x, after the first session, or after an `<audio>` element or `speechSynthesis` has played, recognition starts but never fires `result`, `error` or `end`. It affects Safari, standalone mode and Chrome on iOS, and only force-quitting the app fixes it. Treat Web Speech as unusable on iPhone.

**MediaRecorder path (records audio and sends it to a speech-to-text API)**
- **Groq Whisper** (`whisper-large-v3-turbo`): **10 RPM, 100 RPD, 1,800 audio seconds/hour, 7,200 audio seconds/day** (current table). Send `language=zh` and a short `prompt` containing the expected sentence. Filter the text Whisper invents on silence; this is commonly reported for Chinese.
- **Gemini Transcribe 1** (`gemini-transcribe-1`): free tier is **30 RPM, 300 RPD**. Accepts webm, opus and m4a, and takes `language_codes:["cmn-Hans-CN"]`. Uses the Interactions endpoint. A good second engine.

**Strategy by platform**
- **Desktop:** Web Speech, with Whisper as fallback.
- **Android:** a tap-to-talk Web Speech session, or MediaRecorder with Whisper when accuracy matters (for example, pronunciation scoring).
- **iOS:** always MediaRecorder with Whisper, then Gemini Transcribe 1 if that fails. Stop recording automatically with an AnalyserNode silence detector, and show a manual "Xong" (done) button.

Sources:
- https://bugs.webkit.org/show_bug.cgi?id=321436
- https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOok2dbmHM
- https://lightrun.com/answers/jamesbrill-react-speech-recognition-react-speech-recognition-does-not-work-in-chrome-for-mobile
- https://lists.w3.org/Archives/Public/public-speech-api/2015May/0000.html
- https://aistudio.google.com/docs/transcribe

## 3. Text-to-speech for Mandarin

**`speechSynthesis` voices by platform**
- **Edge desktop:** "Microsoft Xiaoxiao Online (Natural)" and other neural voices. They need the network, and the full voice list may only appear after the first utterance.
- **Chrome desktop:** "Google 普通话（中国大陆）". It is a network voice, has no boundary events, and is affected by the **14–15 s cut-off** bug. The pause/resume workaround helps on desktop but **breaks Android**.
- **Chrome Android:** `getVoices()` returns locales, not the voices actually installed. If the Chinese voice pack isn't installed, it falls back to English.
- **Edge Android:** returns an empty voice list.
- **iOS:** usually Tingting (compact). Downloaded or enhanced voices may be missing from the list. Mandarin can come out as **Cantonese** depending on the device's Spoken Content language setting.

**Unofficial `translate_tts` endpoint** (tested 2026-12-22)
- Returns HTTP 200 `audio/mpeg` in 0.3–0.5 s.
- A 220-character request returned **HTTP 400**, so keep each chunk well under 200 characters.
- Sends **no CORS headers**, so it only works through `<audio src>`, not fetch or Web Audio.
- Has no SLA. Bursts lead to 429s. Use it only as a fallback, one request at a time.

**Paid or free-tier TTS APIs** (CORS confirmed by preflight)

| Service | Free allowance | Paid price | Notes |
|---|---|---|---|
| **Google Cloud TTS** | 4M chars/month Standard and WaveNet; 1M chars/month Neural2 and Chirp 3 HD | $4, $16 and $30 per M chars | **Billing must be enabled.** Restrict the API key to your site's address (HTTP referrer). |
| **Azure Speech F0** | 0.5M neural chars/month (`zh-CN-XiaoxiaoNeural`) plus 5 STT hours | — | Issue short-lived tokens from the Supabase Edge Function so the key never sits in the browser. |
| **Gemini TTS** | **3 RPM / 10 RPD** on the free tier (since 2026-11-03) | Paid only otherwise | Slow. Not suitable for conversation. |
| **Groq Orpheus** | — | — | English and Arabic only. |

Expected volume is about 150K Chinese characters a month, which fits inside the Azure F0 or Google free allowance.

**Recommendation: one `speak(text)` interface with an ordered list of engines**
1. A good local or online voice when one is detected: Edge Xiaoxiao, Chrome Google 普通话, or an iOS zh-CN voice whose output was checked.
2. Cloud TTS (Google or Azure) when the user has set it up.
3. `translate_tts`.

How to make playback smooth:
- Speak **sentence by sentence**, and prefetch sentence N+1 while N plays.
- Cache audio in Cache Storage keyed by a hash of the text. Lesson phrases then play instantly and work offline.
- Reuse one `<audio>` element and unlock it on the first tap (iOS).
- Keep `SpeechSynthesisUtterance` objects referenced so they aren't garbage-collected before `onend` fires.
- Add a watchdog: estimated duration (about 0.25 s per Chinese character, adjusted for rate) plus 2 s, then move on.

Sources:
- https://readium.org/speech/docs/WebSpeech.html
- https://www.caktusgroup.com/blog/2025/11/03/the-halting-problem/
- https://github.com/phetsims/utterance-queue/issues/60
- https://developer.apple.com/forums/thread/772348
- https://cloud.google.com/text-to-speech/pricing
- https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/
- https://discuss.ai.google.dev/t/ai-studio-generate-speech-gemini-tts-11-3/198051

## 4. Making the conversation feel smooth

**Stream sentence by sentence.** Ask the LLM for one line per sentence, `ZH | pinyin | VI`. Send the ZH part to TTS as soon as a newline arrives.
- Split on 。！？； and on line breaks.
- Merge chunks shorter than about 4 Chinese characters.
- Split at commas when a chunk is longer than about 30 characters.
- Speech then starts after the first sentence instead of after the full reply. About 600–900 ms end to end feels conversational.

**Endpointing (deciding the learner has finished).** People speaking their first language leave 100–300 ms gaps between turns. Second-language speakers pause longer and more often, including in the middle of a clause, and lower-level learners even more so.
- **Engineering default (estimate, tune it):** end the turn after **1.8 s of silence** for beginners and 1.2 s for advanced learners.
- Extend to **3 s** when the partial transcript is under 3 characters or ends mid-phrase.
- Cap one utterance at 30 s.
- Show a visible countdown ring and a "Xong" button.
- For reference, OpenAI's voice API examples use 500 ms of silence, and even its slowest automatic setting still interrupts some users.

**Barge-in and echo**
- Chrome does not cancel echo from audio that doesn't come through a WebRTC call, and `speechSynthesis` is such audio.
- Chrome 141 added `echoCancellation:"all"`, but it only applies to `getUserMedia` streams, not to the Web Speech recognizer.
- So by default: **half-duplex**. Stop recognition while TTS plays and start listening again 250–400 ms after it ends.
- Allow barge-in only by a tap. With headphones, allow voice barge-in with a high VAD threshold, and drop any transcript that closely matches the TTS text.

**Hide the waiting time**
- Add `<link rel=preconnect>` hints for the API hosts.
- Show a "thinking" animation or play a short sound right after the learner stops.
- Cancel all TTS before a new turn starts.

Sources:
- https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10077995/
- https://pmc.ncbi.nlm.nih.gov/articles/PMC9280629
- https://pure.mpg.de/pubman/item/item_3196501_5/component/file_3282303/VanOs_etal_2020_Fluency%20in%20dialogue.pdf
- https://developers.openai.com/api/docs/guides/realtime-vad
- https://community.openai.com/t/semantic-vad-request-for-additional-eagerness-settings-below-low/1367398
- https://www.github.com/webrtc/samples/issues/1243
- https://groups.google.com/a/chromium.org/g/blink-dev/c/x5nfoaUAUWY
- https://www.assemblyai.com/blog/stream-llm-output-to-tts
