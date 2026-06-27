import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function EducationalPanel() {
  return (
    <div className="w-full rounded-lg border border-border/30 bg-card/30 p-1">
      <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="item-1" className="border-border/30 border-b-0 px-3">
          <AccordionTrigger className="font-mono text-sm tracking-wide text-foreground hover:text-primary hover:no-underline py-4">
            <strong>WHAT IS AN EXOPLANET?</strong>
          </AccordionTrigger>
          <AccordionContent className="text-muted-foreground text-sm leading-relaxed pb-4">
            An exoplanet is a planet located outside our solar system, orbiting a star other than the Sun. Because they are immensely far away and outshone by the brilliant glare of their host stars, they are incredibly difficult to observe directly. Instead, astronomers rely on indirect methods to detect their presence.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2" className="border-border/30 border-b-0 px-3">
          <AccordionTrigger className="font-mono text-sm tracking-wide text-foreground hover:text-primary hover:no-underline py-4">
            <strong>HOW DOES TRANSIT DETECTION WORK?</strong>
          </AccordionTrigger>
          <AccordionContent className="text-muted-foreground text-sm leading-relaxed pb-4 space-y-3">
            <p>The transit method involves measuring the light output (flux) of a star over an extended period. If a planet crosses (transits) in front of the star from our line of sight, it blocks a tiny fraction of the star's light.</p>
            <p>This creates a characteristic U-shaped dip in the "light curve." By analyzing the depth, duration, and frequency of these dips, we can deduce the planet's size and orbital period.</p>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-3" className="border-0 px-3">
          <AccordionTrigger className="font-mono text-sm tracking-wide text-foreground hover:text-primary hover:no-underline py-4">
            <strong>WHAT IS THIS NEURAL NETWORK DOING?</strong>
          </AccordionTrigger>
          <AccordionContent className="text-muted-foreground text-sm leading-relaxed pb-4 space-y-3">
            <p>Identifying transits manually is impossible given the massive volume of data from missions like Kepler and TESS. Stars also exhibit natural variability (stellar spots, flares) that mimic transits.</p>
            <p>This Convolutional Neural Network (CNN) has been trained on thousands of labeled light curves. It processes the 1D signal just like an image CNN processes pixels, learning to extract the exact structural features that distinguish a true planetary transit from random stellar noise.</p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
