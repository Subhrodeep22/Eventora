import { ArrowUpRight, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const colors = [
  { name: 'Coral', hex: '#FF6740', role: 'Primary accent' },
  { name: 'Charcoal', hex: '#171717', role: 'Primary text' },
  { name: 'Warm white', hex: '#FAF9F6', role: 'Page background' },
  { name: 'White', hex: '#FFFFFF', role: 'Card surface' },
  { name: 'Success', hex: '#18764B', role: 'Positive state' },
  { name: 'Warning', hex: '#8D5100', role: 'Attention state' },
  { name: 'Error', hex: '#B42318', role: 'Error state' },
];

function App() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="preview-shell flex h-[72px] items-center justify-between border-b border-border">
        <a
          aria-label="Eventora design system preview"
          className="preview-wordmark text-[1.4rem] leading-none"
          href="#top"
        >
          eventora<span className="text-primary">.</span>
        </a>
        <span className="hidden text-sm font-medium text-muted-foreground sm:inline">
          Design system preview
        </span>
      </header>

      <main id="top" className="preview-shell">
        <section className="grid items-center gap-10 py-14 md:grid-cols-[1.08fr_0.92fr] md:gap-16 md:py-20">
          <div className="max-w-[600px]">
            <p className="preview-eyebrow mb-5">Brand foundations</p>
            <h1 className="font-display text-5xl font-semibold leading-[1.02] sm:text-6xl md:text-7xl">
              Eventora<span className="text-primary">.</span>
            </h1>
            <p className="mt-5 font-display text-2xl font-medium sm:text-3xl">
              Life happens live.
            </p>
            <p className="mt-4 max-w-[42ch] text-base leading-7 text-muted-foreground">
              A visual foundation for finding the shows, gatherings and nights
              worth remembering.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button>Explore the system</Button>
              <Button variant="outline">Secondary action</Button>
            </div>
          </div>

          <div
            aria-label="Coral brand color with Eventora ticket symbol"
            className="brand-stage"
            role="img"
          >
            <div className="brand-stage-mark">
              <Ticket
                aria-hidden="true"
                className="size-[88px]"
                strokeWidth={1.2}
              />
            </div>
            <span className="absolute bottom-5 left-5 text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
              Eventora coral
            </span>
          </div>
        </section>

        <section
          aria-labelledby="color-heading"
          className="border-t border-border py-12 md:py-16"
        >
          <div className="mb-7 max-w-[620px]">
            <h2
              id="color-heading"
              className="font-display text-3xl font-semibold sm:text-4xl"
            >
              Color with a pulse
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Coral brings the energy. Charcoal and warm neutrals keep every
              detail easy to read.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {colors.map((color) => (
              <div key={color.name} className="min-w-0">
                <div
                  aria-label={`${color.name}, ${color.hex}`}
                  className="swatch border border-black/5"
                  role="img"
                  style={{ backgroundColor: color.hex }}
                />
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold">
                    {color.name}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {color.hex}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {color.role}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="type-heading"
          className="border-t border-border py-12 md:py-16"
        >
          <div className="mb-8 max-w-[620px]">
            <h2
              id="type-heading"
              className="font-display text-3xl font-semibold sm:text-4xl"
            >
              Type that sets the tone
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Space Grotesk gives headlines their character. Inter keeps the
              everyday details clear.
            </p>
          </div>
          <div className="grid gap-8 md:grid-cols-2 md:gap-12">
            <div>
              <p className="preview-eyebrow mb-4">Display / Space Grotesk</p>
              <p className="type-specimen text-4xl leading-[1.08] sm:text-5xl">
                Make tonight
                <br />
                count.
              </p>
              <p className="mt-4 text-sm text-muted-foreground">
                600 / 48px / 1.08
              </p>
            </div>
            <div>
              <p className="preview-eyebrow mb-4">Body / Inter</p>
              <p className="max-w-[48ch] text-base leading-7">
                The right details make it easier to say yes. Clear labels,
                helpful context and comfortable reading sizes carry through the
                experience.
              </p>
              <p className="mt-4 text-sm text-muted-foreground">
                400 / 16px / 1.75
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="components-heading"
          className="border-t border-border py-12 md:py-16"
        >
          <div className="mb-8 max-w-[620px]">
            <h2
              id="components-heading"
              className="font-display text-3xl font-semibold sm:text-4xl"
            >
              Familiar, considered controls
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Clear states and visible focus keep common actions comfortable on
              every device.
            </p>
          </div>

          <div className="grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <div className="space-y-7">
              <div>
                <p className="preview-eyebrow mb-3">Buttons</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button>Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Quiet</Button>
                  <Button variant="destructive">Destructive</Button>
                </div>
              </div>

              <Card>
                <CardHeader>
                  <div className="mb-1 flex items-center justify-between gap-4">
                    <p className="preview-eyebrow">Card / sample event</p>
                    <Ticket
                      aria-hidden="true"
                      className="size-5 text-primary"
                    />
                  </div>
                  <CardTitle>Live music, up close.</CardTitle>
                  <CardDescription>
                    A sample card surface with room for event details and price.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between border-t border-border pt-4">
                    <span className="text-sm text-muted-foreground">
                      Entry from
                    </span>
                    <span className="font-display text-xl font-semibold">
                      $24
                    </span>
                  </div>
                </CardContent>
                <CardFooter className="justify-end">
                  <Button variant="outline" size="sm">
                    Sample action
                    <ArrowUpRight aria-hidden="true" />
                  </Button>
                </CardFooter>
              </Card>
            </div>

            <form
              className="max-w-[440px]"
              onSubmit={(event) => event.preventDefault()}
            >
              <p className="preview-eyebrow mb-5">Form controls</p>
              <div className="space-y-2">
                <Label htmlFor="preview-email">Email address</Label>
                <Input
                  autoComplete="email"
                  id="preview-email"
                  placeholder="you@example.com"
                  type="email"
                />
                <p className="text-sm leading-6 text-muted-foreground">
                  Labels stay visible. Helper text adds context without relying
                  on placeholder copy.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button type="submit">Button sample</Button>
                <Button disabled type="button" variant="secondary">
                  Disabled state
                </Button>
              </div>
            </form>
          </div>
        </section>
      </main>

      <footer className="mt-4 border-t border-border">
        <div className="preview-shell flex min-h-16 items-center justify-between gap-4 text-sm text-muted-foreground">
          <span className="preview-wordmark text-foreground">
            eventora<span className="text-primary">.</span>
          </span>
          <span>Life happens live.</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
