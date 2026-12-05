"use client";

import { motion } from "framer-motion";
import Heading from "@/components/ui/Heading";
import Text from "@/components/ui/Text";

export default function ResearchHero() {
  return (
    <section className="pt-[72px] bg-gradient-to-b from-white via-white to-sand-light/20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-20 lg:pb-12 text-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="max-w-3xl mx-auto"
        >
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sand-light/60 border border-sand/50 font-body text-xs font-semibold uppercase tracking-[0.16em] text-copper">
            FinSight · FinTech Intelligence
          </span>

          <Heading as="h1" className="mt-5">
            Financial intelligence,{" "}
            <span className="text-copper">without the noise.</span>
          </Heading>

          <Text size="lg" muted className="mt-5 max-w-2xl mx-auto">
            Explore financial markets, fintech companies, banking developments
            and regulatory changes through AI-powered research backed by real
            sources.
          </Text>
        </motion.div>
      </div>
    </section>
  );
}

