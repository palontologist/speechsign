# SpeechSign landing-page research

Research notes and design decisions for the SpeechSign homepage. The references are used for patterns, not copied layouts or assets.

## Product and conversion principles

The homepage should make the offer understandable before the visitor scrolls:

- **Name the category and audience.** The hero says this is live ASL ↔ English for Deaf and hearing conversation partners, then states the outcome in plain language.
- **Let people try the product immediately.** The hero features the working two-way WebRTC relay, so visitors can try speech and sign input without an account wall. Camera and microphone access are only requested after they start a session.
- **Keep one primary action.** “Try live relay” is the shared nav/hero action. Transcript-to-video generation and supporting sections remain secondary.
- **Show the real product.** Generated output uses Sign-Speak's video; the fallback uses the existing pose viewer. There are no fabricated dashboards, usage claims, customer logos, or testimonials.
- **Use concrete copy.** Describe the actions—speak, sign, read, respond—rather than broad AI or accessibility claims. Be clear that transcript video generation is asynchronous while the WebRTC relay is the real-time experience.
- **Make the path legible.** Sticky navigation points to Live Relay, Transcript → Sign, How it Works, and Found 34. A mobile disclosure menu, visible focus, labels, and live status feedback keep those routes usable.

These decisions use the supplied YC landing-page principles: specific ICP and value proposition, a try-it-now demo, short customer-facing copy, before/after clarity, a visible real product, one primary CTA, and no invented proof. Pricing, customer logos, quantified results, or testimonials should only be added when the product has real evidence for them.

## References reviewed

### HeyClicky

- [HeyClicky homepage](https://www.heyclicky.com/)
- [Outpace Studios' HeyClicky case study](https://outpacestudios.com/work/heyclicky)

The product is presented through a desktop-like interface that makes the “AI buddy on your computer” category concrete. The page puts its download action and platform details near the top, then uses product windows, feature clips, social proof, pricing, and FAQs to answer the next questions. Outpace's case page shows the actual brand and product screens instead of relying on abstract feature illustrations.

**Applied here:** put the working live relay in the hero and use actual generated output in the secondary transcript tool. Keep the UI original and restrained rather than recreating HeyClicky's desktop metaphor or playful brand.

### Founders, Inc. portfolio

- [ION portfolio page](https://f.inc/portfolio/ion)
- [Halo portfolio page](https://f.inc/portfolio/halo)

ION's page leads with a short category/value line, then gives concise founder, industry, and company context with a clear “Request an intro” action. Halo pairs a simple outcome-led headline with a readable explanation of how the product works and who it serves.

**Applied here:** use a short, descriptive hero; label the relationship between SpeechSign and Found 34 explicitly; keep the Found 34 section clear that it is in development and not part of the live experience yet.

## Accessibility and interaction checks

[W3C WAI's design guidance](https://www.w3.org/WAI/tips/designing/) calls for sufficient contrast, not relying on color alone, identifiable interactive elements, consistent navigation, labeled fields, clear feedback, responsive layouts, and alternatives for media. The implementation also keeps the relay's camera/microphone opt-in and respects `prefers-reduced-motion`.

## Sign-Speak product constraints reflected in copy

- The real-time path is a WebRTC session using Sign-Speak recognition and avatar modalities.
- Omi and typed phrases use Sign-Speak's background sign-generation endpoint and return a video when the job completes; it is not positioned as instant streaming.
- The Found 34 video panel is an explicit empty state until a real demo clip is supplied.
- ASL is the current language target. AI output is described as assistive, not as a replacement for a qualified interpreter in high-stakes conversations.

## Sources

- [Sign-Speak API overview](https://docs.sign-speak.com/)
- [Sign-Speak real-time WebRTC guide](https://docs.sign-speak.com/guides/realtime)
- [Sign-Speak background jobs](https://docs.sign-speak.com/guides/jobs)
- [W3C Web Accessibility Initiative: Designing for Web Accessibility](https://www.w3.org/WAI/tips/designing/)
