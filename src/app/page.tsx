import MarketingNav from '@/components/MarketingNav';
import HeroTryDemo from '@/components/HeroTryDemo';
import RelayConsole from '@/components/RelayConsole';
import TranscriptSignPanel from '@/components/TranscriptSignPanel';

const Arrow = () => <span aria-hidden="true">↗</span>;

export default function HomePage() {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[60] rounded-md bg-white px-4 py-3 font-semibold text-black focus:not-sr-only"
      >
        Skip to content
      </a>
      <MarketingNav />

      <main id="main-content">
        <section id="top" className="marketing-grid relative isolate overflow-hidden border-b border-white/[0.06]">
          <div className="marketing-glow pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:pb-24 lg:pt-20">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-[11px] font-medium tracking-[0.02em] text-fg-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#27a644]" aria-hidden="true" />
                FOR DEAF AND HARD-OF-HEARING PEOPLE + HEARING PARTNERS
              </div>
              <h1 className="max-w-[13ch] text-[clamp(3.125rem,7vw,5.475rem)] font-semibold leading-[0.99] tracking-[-0.075em] text-fg">
                Live{' '}
                <span className="binary-word">
                  ASL
                  <span className="binary-word__code" aria-hidden="true">
                    01000001 01010011 01001100
                  </span>
                </span>{' '}
                ↔ English for everyday conversations.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-fg-2 sm:text-[17px] sm:leading-8">
                Turn spoken English into a signing avatar—and signed ASL into text and voice—in one
                browser conversation.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-fg-2">
                <span>Sign input through your camera</span>
                <span aria-hidden="true" className="text-white/20">/</span>
                <span>Speech input through your microphone</span>
              </div>
            </div>

            <div id="live-translation" className="scroll-mt-24 relative mx-auto w-full max-w-[700px] lg:ml-auto">
              <div className="absolute -inset-8 -z-10 rounded-[40px] bg-[#7170ff]/[0.08] blur-3xl" aria-hidden="true" />
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-2">01 / Live relay · Sign-Speak WebRTC</p>
              <RelayConsole compact />
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 border-b border-white/[0.06] bg-[#0b0c0d]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
            <div className="mb-10 max-w-2xl">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-fg-2">02 / The loop</p>
              <h2 className="text-3xl font-semibold tracking-[-0.05em] text-fg sm:text-4xl">From split channels to shared turns.</h2>
              <p className="mt-4 text-sm leading-6 text-fg-2">
                If speech and sign happen in separate channels, conversation partners have to bridge
                the gap themselves. SpeechSign brings both directions into one browser session.
              </p>
            </div>
            <div className="mb-4 grid gap-3 md:grid-cols-2">
              <article className="rounded-xl border border-line bg-[#0b0c0d] p-5 sm:p-6">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-2">Without a shared channel</span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-fg">A spoken turn and a signed turn stay apart.</h3>
                <p className="mt-2 text-sm leading-6 text-fg-2">People must pause to find another way to communicate.</p>
              </article>
              <article className="rounded-xl border border-[#7170ff]/20 bg-[#7170ff]/[0.055] p-5 sm:p-6">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b9b8ff]">With SpeechSign</span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-fg">One live session carries both directions.</h3>
                <p className="mt-2 text-sm leading-6 text-fg-2">Speech can become a signing avatar; ASL can return as text and voice.</p>
              </article>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {[
                { number: '01', title: 'Start when ready', body: 'Connect to open a live session. Your browser asks for camera and microphone access at that moment.' },
                { number: '02', title: 'Speak or sign', body: 'Sign-Speak processes speech and ASL streams through its real-time WebRTC API.' },
                { number: '03', title: 'Respond naturally', body: 'Speech can render as a signing avatar; recognized signs can be read and spoken back.' },
              ].map((step) => (
                <article key={step.number} className="rounded-xl border border-line bg-surface p-5 sm:p-6">
                  <span className="font-mono text-xs text-[#aeb0ff]">{step.number}</span>
                  <h3 className="mt-8 text-lg font-semibold tracking-tight text-fg">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-fg-2">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="transcript-to-sign" className="scroll-mt-24 border-b border-white/[0.06]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
            <div className="mb-8 grid gap-5 md:grid-cols-[0.9fr_1.1fr] md:items-end">
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-fg-2">03 / Transcript to sign</p>
                <h2 className="max-w-[15ch] text-3xl font-semibold leading-tight tracking-[-0.05em] text-fg sm:text-4xl">
                  From Omi transcript to signed video.
                </h2>
              </div>
              <p className="max-w-xl text-sm leading-6 text-fg-2 md:justify-self-end">
                Sign-Speak creates a signing video for each transcript. The Omi webhook captures
                transcript segments; this page turns them into avatar output while it stays open.
              </p>
            </div>
            <TranscriptSignPanel />
            <p className="mt-4 text-xs leading-5 text-fg-2">
              Omi transcript jobs use Sign-Speak&apos;s asynchronous video generation. The live relay
              above is the real-time, streamed experience.
            </p>
            <div className="mt-12 grid items-start gap-6 lg:grid-cols-[0.7fr_1.3fr] lg:gap-12">
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-fg-2">One-off phrase · asynchronous</p>
                <h3 className="text-2xl font-semibold leading-tight tracking-[-0.04em] text-fg">Need a single line signed?</h3>
                <p className="mt-3 text-sm leading-6 text-fg-2">
                  Type or dictate a phrase for a generated signing video. For live sign input, jump
                  back to the relay above and use its camera and hold-to-sign controls.
                </p>
              </div>
              <HeroTryDemo />
            </div>
          </div>
        </section>

        <section id="found-34" className="scroll-mt-24">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-fg-2">04 / Found 34</p>
                <div className="mb-4 inline-flex rounded-full border border-[#7170ff]/25 bg-[#7170ff]/[0.08] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.13em] text-[#b9b8ff]">
                  In development
                </div>
                <h2 className="max-w-[13ch] text-3xl font-semibold leading-tight tracking-[-0.05em] text-fg sm:text-4xl">
                  Communication instincts, closer to the edge.
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-6 text-fg-2">
                  Found 34 explores how expert behaviors can become small, fast instincts on local
                  hardware. It is a connected direction for SpeechSign—not a feature in this live
                  demo yet.
                </p>
                <a
                  href="https://github.com/palontologist/unibot-muscle-memory"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 px-4 text-sm font-medium text-fg transition-colors hover:bg-white/[0.06]"
                >
                  Explore the instinct layer <Arrow />
                </a>
              </div>

              <div className="preview-card overflow-hidden rounded-2xl bg-[#0f1011]">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                  <span className="text-xs font-medium text-fg-2">Found 34 · demo</span>
                  <span className="rounded-full bg-[#191a1b] px-2.5 py-1 text-[10px] font-medium text-fg-2">Coming soon</span>
                </div>
                <div className="found34-video-placeholder grid min-h-[250px] place-items-center px-5 py-10 sm:min-h-[320px]">
                  <div className="max-w-xs text-center">
                    <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-white/15 bg-white/[0.04] text-white/75">
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="ml-0.5 h-5 w-5">
                        <path d="m9 6 9 6-9 6V6Z" fill="currentColor" />
                      </svg>
                    </span>
                    <p className="mt-4 text-sm font-medium text-fg">Demo video coming soon</p>
                    <p className="mt-1 text-xs leading-5 text-fg-2">
                      This space is ready for the Found 34 walkthrough.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.07]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-fg-2 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>SpeechSign · Speech and sign, in conversation.</span>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a href="#live-translation" className="hover:text-fg">Live relay</a>
            <a href="#transcript-to-sign" className="hover:text-fg">Omi transcript</a>
            <a href="#found-34" className="hover:text-fg">Found 34</a>
          </div>
        </div>
      </footer>
    </>
  );
}
